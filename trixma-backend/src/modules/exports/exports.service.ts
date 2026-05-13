import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { buildCsv, type CsvRow } from '../../common/csv';

interface DateRange {
  from?: string;
  to?: string;
}

@Injectable()
export class ExportsService {
  constructor(private prisma: PrismaService) {}

  // -------------------------------------------------------------------------
  // Invoices: one row per invoice (summary level).
  // Use this for general accounting; line-item granularity comes from invoice-items.csv.
  async invoicesCsv(userId: string, range: DateRange): Promise<string> {
    const where = {
      userId,
      ...this.dateClause(range, 'createdAt'),
    };
    const rows = await this.prisma.invoice.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: { client: { select: { name: true, code: true } } },
    });

    const header = [
      'invoice_number',
      'document_type',
      'client_name',
      'client_code',
      'status',
      'currency',
      'issued_at',
      'due_date',
      'subtotal',
      'discount_amount',
      'tax_rate',
      'tax_amount',
      'total_amount',
      'amount_paid',
      'balance_due',
    ];
    const data: CsvRow[] = rows.map((i) => [
      i.invoiceNumber,
      i.documentType,
      i.client.name,
      i.client.code ?? '',
      i.status,
      i.currency ?? '',
      i.createdAt.toISOString().slice(0, 10),
      i.dueDate ? i.dueDate.toISOString().slice(0, 10) : '',
      i.subtotal.toString(),
      i.discountAmount.toString(),
      i.taxRate.toString(),
      i.taxAmount.toString(),
      i.totalAmount.toString(),
      i.amountPaid.toString(),
      i.totalAmount.sub(i.amountPaid).toString(),
    ]);
    return buildCsv(header, data);
  }

  // Invoice line items: one row per item, joined back to its invoice.
  // Useful for revenue-by-item or category-style accounting.
  async invoiceItemsCsv(userId: string, range: DateRange): Promise<string> {
    const items = await this.prisma.invoiceItem.findMany({
      where: {
        invoice: {
          userId,
          ...this.dateClause(range, 'createdAt'),
        },
      },
      orderBy: [{ invoice: { createdAt: 'asc' } }, { position: 'asc' }],
      include: {
        invoice: {
          include: { client: { select: { name: true } } },
        },
      },
    });

    const header = [
      'invoice_number',
      'client_name',
      'issued_at',
      'item_position',
      'item_name',
      'quantity',
      'price',
      'line_total',
      'currency',
    ];
    const data: CsvRow[] = items.map((it) => [
      it.invoice.invoiceNumber,
      it.invoice.client.name,
      it.invoice.createdAt.toISOString().slice(0, 10),
      it.position,
      it.itemName,
      it.quantity.toString(),
      it.price.toString(),
      it.total.toString(),
      it.invoice.currency ?? '',
    ]);
    return buildCsv(header, data);
  }

  // Payments received.
  async paymentsCsv(userId: string, range: DateRange): Promise<string> {
    const payments = await this.prisma.payment.findMany({
      where: {
        invoice: { userId },
        ...this.dateClause(range, 'paidAt'),
      },
      orderBy: { paidAt: 'asc' },
      include: {
        invoice: {
          select: {
            invoiceNumber: true,
            currency: true,
            client: { select: { name: true } },
          },
        },
      },
    });

    const header = [
      'paid_at',
      'invoice_number',
      'client_name',
      'amount',
      'currency',
      'method',
      'notes',
    ];
    const data: CsvRow[] = payments.map((p) => [
      p.paidAt.toISOString().slice(0, 10),
      p.invoice.invoiceNumber,
      p.invoice.client.name,
      p.amount.toString(),
      p.invoice.currency ?? '',
      p.method ?? '',
      p.notes ?? '',
    ]);
    return buildCsv(header, data);
  }

  // Expenses log (both billable + personal).
  async expensesCsv(userId: string, range: DateRange): Promise<string> {
    const expenses = await this.prisma.expense.findMany({
      where: { userId, ...this.dateClause(range, 'date') },
      orderBy: { date: 'asc' },
      include: { client: { select: { name: true } } },
    });

    const header = [
      'date',
      'vendor',
      'category',
      'amount',
      'currency',
      'billable',
      'billed',
      'client_name',
      'notes',
    ];
    const data: CsvRow[] = expenses.map((e) => [
      e.date.toISOString().slice(0, 10),
      e.vendor,
      e.category ?? '',
      e.amount.toString(),
      e.currency ?? '',
      e.billable ? 'true' : 'false',
      e.billed ? 'true' : 'false',
      e.client?.name ?? '',
      e.notes ?? '',
    ]);
    return buildCsv(header, data);
  }

  // Time entries log (for billable-hours tracking).
  async timeEntriesCsv(userId: string, range: DateRange): Promise<string> {
    const entries = await this.prisma.timeEntry.findMany({
      where: { userId, ...this.dateClause(range, 'date') },
      orderBy: { date: 'asc' },
      include: { client: { select: { name: true } } },
    });

    const header = [
      'date',
      'client_name',
      'description',
      'hours',
      'hourly_rate',
      'amount',
      'billed',
      'notes',
    ];
    const data: CsvRow[] = entries.map((t) => [
      t.date.toISOString().slice(0, 10),
      t.client?.name ?? '',
      t.description,
      t.hours.toString(),
      t.hourlyRate.toString(),
      t.hours.mul(t.hourlyRate).toString(),
      t.billed ? 'true' : 'false',
      t.notes ?? '',
    ]);
    return buildCsv(header, data);
  }

  private dateClause(range: DateRange, field: 'createdAt' | 'paidAt' | 'date') {
    const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
    if (!range.from && !range.to) return {};
    const clause: Record<string, Date> = {};
    if (range.from && isYmd(range.from)) clause.gte = new Date(range.from);
    if (range.to && isYmd(range.to)) {
      const end = new Date(range.to);
      // Inclusive end-of-day for timestamp columns; harmless for dates.
      end.setUTCHours(23, 59, 59, 999);
      clause.lte = end;
    }
    return Object.keys(clause).length > 0 ? { [field]: clause } : {};
  }
}
