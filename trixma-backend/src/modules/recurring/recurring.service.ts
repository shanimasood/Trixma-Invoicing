import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma, RecurringCadence } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { InvoicesService } from '../invoices/invoices.service';
import { localTodayAsUtcMidnight } from '../../common/dates';
import { CreateRecurringDto } from './dto/create-recurring.dto';
import { UpdateRecurringDto } from './dto/update-recurring.dto';

@Injectable()
export class RecurringService {
  private readonly logger = new Logger(RecurringService.name);

  constructor(
    private prisma: PrismaService,
    private invoices: InvoicesService,
  ) {}

  async create(userId: string, dto: CreateRecurringDto) {
    await this.assertClientOwned(userId, dto.clientId);
    const startDate = new Date(dto.startDate);
    return this.prisma.recurringInvoice.create({
      data: {
        userId,
        clientId: dto.clientId,
        cadence: dto.cadence,
        startDate,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        nextRunAt: startDate,
        active: dto.active ?? true,
        discountType: dto.discountType ?? 'none',
        discountValue: dto.discountValue ?? 0,
        taxRate: dto.taxRate ?? 0,
        terms: dto.terms,
        notes: dto.notes,
        items: dto.items as unknown as Prisma.JsonArray,
      },
    });
  }

  list(userId: string) {
    return this.prisma.recurringInvoice.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true } },
      },
    });
  }

  async getOne(userId: string, id: string) {
    const r = await this.prisma.recurringInvoice.findFirst({
      where: { id, userId },
      include: { client: { select: { id: true, name: true } } },
    });
    if (!r) throw new NotFoundException('Recurring invoice not found');
    return r;
  }

  async update(userId: string, id: string, dto: UpdateRecurringDto) {
    await this.getOne(userId, id);
    if (dto.clientId) await this.assertClientOwned(userId, dto.clientId);
    return this.prisma.recurringInvoice.update({
      where: { id },
      data: {
        ...(dto.clientId !== undefined && { clientId: dto.clientId }),
        ...(dto.cadence !== undefined && { cadence: dto.cadence }),
        ...(dto.startDate !== undefined && { startDate: new Date(dto.startDate) }),
        ...(dto.endDate !== undefined && {
          endDate: dto.endDate ? new Date(dto.endDate) : null,
        }),
        ...(dto.active !== undefined && { active: dto.active }),
        ...(dto.discountType !== undefined && { discountType: dto.discountType }),
        ...(dto.discountValue !== undefined && { discountValue: dto.discountValue }),
        ...(dto.taxRate !== undefined && { taxRate: dto.taxRate }),
        ...(dto.terms !== undefined && { terms: dto.terms }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
        ...(dto.items !== undefined && { items: dto.items as unknown as Prisma.JsonArray }),
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.getOne(userId, id);
    await this.prisma.recurringInvoice.delete({ where: { id } });
    return { id };
  }

  // Daily cron: generate the next invoice for any template whose nextRunAt
  // has been reached and that hasn't expired. Runs at 01:30 to stay clear of
  // the overdue-flag cron at 01:00.
  @Cron(CronExpression.EVERY_DAY_AT_1AM, { timeZone: process.env.TZ ?? 'UTC' })
  async runDue() {
    const today = localTodayAsUtcMidnight();

    const due = await this.prisma.recurringInvoice.findMany({
      where: {
        active: true,
        nextRunAt: { lte: today },
        OR: [{ endDate: null }, { endDate: { gte: today } }],
      },
    });

    if (due.length === 0) {
      this.logger.debug('Recurring cron: nothing due.');
      return;
    }

    for (const t of due) {
      try {
        await this.fire(t);
      } catch (err) {
        this.logger.error(
          `Recurring cron: template ${t.id} failed: ${(err as Error).message}`,
        );
      }
    }

    this.logger.log(`Recurring cron: processed ${due.length} template(s).`);
  }

  private async fire(template: Awaited<ReturnType<typeof this.prisma.recurringInvoice.findMany>>[number]) {
    const items = (template.items as unknown as Array<{
      itemName: string;
      quantity: number;
      price: number;
    }>) ?? [];
    if (items.length === 0) {
      this.logger.warn(
        `Recurring template ${template.id} has no items — skipping.`,
      );
      return;
    }

    const created = await this.invoices.create(template.userId, {
      clientId: template.clientId,
      // Auto-generate number; auto-generated status defaults to draft.
      status: 'draft',
      discountType: template.discountType,
      discountValue: template.discountValue.toNumber(),
      taxRate: template.taxRate.toNumber(),
      terms: template.terms ?? undefined,
      notes: template.notes ?? undefined,
      items: items.map((it, idx) => ({
        itemName: it.itemName,
        quantity: it.quantity,
        price: it.price,
        position: idx,
      })),
    });

    const next = this.advance(template.nextRunAt, template.cadence);
    await this.prisma.recurringInvoice.update({
      where: { id: template.id },
      data: {
        lastRunAt: new Date(),
        lastInvoiceId: created.id,
        nextRunAt: next,
      },
    });
  }

  private advance(from: Date, cadence: RecurringCadence): Date {
    const d = new Date(from);
    switch (cadence) {
      case RecurringCadence.weekly: d.setUTCDate(d.getUTCDate() + 7); break;
      case RecurringCadence.monthly: d.setUTCMonth(d.getUTCMonth() + 1); break;
      case RecurringCadence.quarterly: d.setUTCMonth(d.getUTCMonth() + 3); break;
      case RecurringCadence.yearly: d.setUTCFullYear(d.getUTCFullYear() + 1); break;
    }
    return d;
  }

  private async assertClientOwned(userId: string, clientId: string) {
    const c = await this.prisma.client.findFirst({
      where: { id: clientId, userId },
      select: { id: true },
    });
    if (!c) throw new NotFoundException('Client not found');
  }
}
