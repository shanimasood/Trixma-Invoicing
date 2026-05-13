import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InvoicesService } from '../invoices/invoices.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';

@Injectable()
export class ExpensesService {
  constructor(
    private prisma: PrismaService,
    private invoices: InvoicesService,
  ) {}

  list(
    userId: string,
    filters: { billed?: string; billable?: string; clientId?: string },
  ) {
    return this.prisma.expense.findMany({
      where: {
        userId,
        ...(filters.billed === 'true'
          ? { billed: true }
          : filters.billed === 'false'
          ? { billed: false }
          : {}),
        ...(filters.billable === 'true'
          ? { billable: true }
          : filters.billable === 'false'
          ? { billable: false }
          : {}),
        ...(filters.clientId ? { clientId: filters.clientId } : {}),
      },
      orderBy: { date: 'desc' },
      include: { client: { select: { id: true, name: true } } },
    });
  }

  async getOne(userId: string, id: string) {
    const exp = await this.prisma.expense.findFirst({
      where: { id, userId },
      include: { client: { select: { id: true, name: true } } },
    });
    if (!exp) throw new NotFoundException('Expense not found');
    return exp;
  }

  async create(userId: string, dto: CreateExpenseDto) {
    if (dto.clientId) await this.assertClientOwned(userId, dto.clientId);
    return this.prisma.expense.create({
      data: {
        userId,
        clientId: dto.clientId ?? null,
        vendor: dto.vendor,
        category: dto.category,
        amount: dto.amount,
        currency: dto.currency,
        date: new Date(dto.date),
        billable: dto.billable ?? false,
        receiptUrl: dto.receiptUrl,
        notes: dto.notes,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateExpenseDto) {
    const existing = await this.getOne(userId, id);
    if (existing.billed) {
      throw new BadRequestException(
        'This expense has been billed and is locked. Delete the linked invoice first.',
      );
    }
    if (dto.clientId !== undefined && dto.clientId) {
      await this.assertClientOwned(userId, dto.clientId);
    }
    return this.prisma.expense.update({
      where: { id },
      data: {
        ...(dto.clientId !== undefined && { clientId: dto.clientId }),
        ...(dto.vendor !== undefined && { vendor: dto.vendor }),
        ...(dto.category !== undefined && { category: dto.category }),
        ...(dto.amount !== undefined && { amount: dto.amount }),
        ...(dto.currency !== undefined && { currency: dto.currency }),
        ...(dto.date !== undefined && { date: new Date(dto.date) }),
        ...(dto.billable !== undefined && { billable: dto.billable }),
        ...(dto.receiptUrl !== undefined && { receiptUrl: dto.receiptUrl }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    });
  }

  async remove(userId: string, id: string) {
    const existing = await this.getOne(userId, id);
    if (existing.billed) {
      throw new BadRequestException(
        'Already billed — delete the linked invoice first to unlock this expense.',
      );
    }
    await this.prisma.expense.delete({ where: { id } });
    return { id };
  }

  // Bundle billable expenses into a single draft invoice. Constraints mirror
  // time entries: same client, all unbilled, all marked billable.
  async billExpenses(userId: string, expenseIds: string[]) {
    const expenses = await this.prisma.expense.findMany({
      where: { id: { in: expenseIds }, userId },
    });
    if (expenses.length !== expenseIds.length) {
      throw new BadRequestException('One or more expenses not found.');
    }
    if (expenses.some((e) => e.billed)) {
      throw new BadRequestException('Some expenses are already billed.');
    }
    if (expenses.some((e) => !e.billable)) {
      throw new BadRequestException(
        'Only expenses marked "billable" can be put on an invoice.',
      );
    }
    const clientIds = new Set(expenses.map((e) => e.clientId).filter(Boolean));
    if (clientIds.size !== 1) {
      throw new BadRequestException(
        'All expenses must belong to the same client (and have a client set).',
      );
    }
    const clientId = [...clientIds][0]!;

    const items = expenses.map((e, idx) => ({
      itemName: e.category ? `${e.vendor} (${e.category})` : e.vendor,
      quantity: 1,
      price: e.amount.toNumber(),
      position: idx,
    }));

    return this.prisma.$transaction(async (tx) => {
      const invoice = await this.invoices.create(userId, {
        clientId,
        status: 'draft',
        items,
      });
      await tx.expense.updateMany({
        where: { id: { in: expenseIds } },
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
