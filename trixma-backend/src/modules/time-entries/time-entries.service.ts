import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InvoicesService } from '../invoices/invoices.service';
import { CreateTimeEntryDto } from './dto/create-time-entry.dto';
import { UpdateTimeEntryDto } from './dto/update-time-entry.dto';

@Injectable()
export class TimeEntriesService {
  constructor(
    private prisma: PrismaService,
    private invoices: InvoicesService,
  ) {}

  list(userId: string, filters: { billed?: string; clientId?: string }) {
    return this.prisma.timeEntry.findMany({
      where: {
        userId,
        ...(filters.billed === 'true'
          ? { billed: true }
          : filters.billed === 'false'
          ? { billed: false }
          : {}),
        ...(filters.clientId ? { clientId: filters.clientId } : {}),
      },
      orderBy: { date: 'desc' },
      include: { client: { select: { id: true, name: true } } },
    });
  }

  async getOne(userId: string, id: string) {
    const entry = await this.prisma.timeEntry.findFirst({
      where: { id, userId },
      include: { client: { select: { id: true, name: true } } },
    });
    if (!entry) throw new NotFoundException('Time entry not found');
    return entry;
  }

  async create(userId: string, dto: CreateTimeEntryDto) {
    if (dto.clientId) await this.assertClientOwned(userId, dto.clientId);
    return this.prisma.timeEntry.create({
      data: {
        userId,
        clientId: dto.clientId ?? null,
        description: dto.description,
        hours: dto.hours,
        hourlyRate: dto.hourlyRate ?? 0,
        date: new Date(dto.date),
        notes: dto.notes,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateTimeEntryDto) {
    const existing = await this.getOne(userId, id);
    if (existing.billed) {
      throw new BadRequestException(
        'This entry has already been billed and is locked. Delete the linked invoice first.',
      );
    }
    if (dto.clientId !== undefined && dto.clientId) {
      await this.assertClientOwned(userId, dto.clientId);
    }
    return this.prisma.timeEntry.update({
      where: { id },
      data: {
        ...(dto.clientId !== undefined && { clientId: dto.clientId }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.hours !== undefined && { hours: dto.hours }),
        ...(dto.hourlyRate !== undefined && { hourlyRate: dto.hourlyRate }),
        ...(dto.date !== undefined && { date: new Date(dto.date) }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    });
  }

  async remove(userId: string, id: string) {
    const existing = await this.getOne(userId, id);
    if (existing.billed) {
      throw new BadRequestException(
        'Already billed — delete the linked invoice first to unlock this entry.',
      );
    }
    await this.prisma.timeEntry.delete({ where: { id } });
    return { id };
  }

  // Convert N unbilled entries into a single draft invoice. All entries must
  // belong to the same client (one invoice per client). Creates a line per
  // entry: name = description, qty = hours, price = hourlyRate.
  async billEntries(userId: string, entryIds: string[]) {
    const entries = await this.prisma.timeEntry.findMany({
      where: { id: { in: entryIds }, userId },
    });
    if (entries.length !== entryIds.length) {
      throw new BadRequestException('One or more entries not found.');
    }
    if (entries.some((e) => e.billed)) {
      throw new BadRequestException('Some entries are already billed.');
    }
    const clientIds = new Set(entries.map((e) => e.clientId).filter(Boolean));
    if (clientIds.size !== 1) {
      throw new BadRequestException(
        'All entries must belong to the same client (and have a client set).',
      );
    }
    const clientId = [...clientIds][0]!;

    const items = entries.map((e, idx) => ({
      itemName: e.description,
      quantity: e.hours.toNumber(),
      price: e.hourlyRate.toNumber(),
      position: idx,
    }));

    return this.prisma.$transaction(async (tx) => {
      const invoice = await this.invoices.create(userId, {
        clientId,
        status: 'draft',
        items,
      });
      await tx.timeEntry.updateMany({
        where: { id: { in: entryIds } },
        data: { billed: true, billedInvoiceId: invoice.id },
      });
      return invoice;
    });
  }

  private async assertClientOwned(userId: string, clientId: string) {
    const c = await this.prisma.client.findFirst({
      where: { id: clientId, userId },
      select: { id: true },
    });
    if (!c) throw new NotFoundException('Client not found');
  }
}
