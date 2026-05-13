import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

interface RangeFilters {
  from?: string; // YYYY-MM-DD
  to?: string;
}

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  // Revenue per month, based on amount_paid (cash-basis style — only counts
  // money actually received). Groups by month of invoice.created_at.
  async revenueByMonth(userId: string, range: RangeFilters) {
    const { from, to } = this.normalizeRange(range, /* defaultMonths */ 12);
    const rows = await this.prisma.$queryRaw<
      Array<{ month: Date; revenue: number; invoice_count: number }>
    >`
      SELECT
        DATE_TRUNC('month', created_at) AS month,
        COALESCE(SUM(amount_paid), 0)::float AS revenue,
        COUNT(*)::int AS invoice_count
      FROM invoices
      WHERE user_id = ${userId}::uuid
        AND status <> 'cancelled'
        AND created_at >= ${from}::date
        AND created_at <  ${to}::date + interval '1 day'
      GROUP BY 1
      ORDER BY 1 ASC
    `;
    return rows.map((r) => ({
      month: new Date(r.month).toISOString().slice(0, 10),
      revenue: r.revenue,
      invoiceCount: r.invoice_count,
    }));
  }

  // Top clients by total amount paid.
  async revenueByClient(userId: string, range: RangeFilters) {
    const { from, to } = this.normalizeRange(range, 12);
    const rows = await this.prisma.$queryRaw<
      Array<{
        client_id: string;
        client_name: string;
        revenue: number;
        invoice_count: number;
      }>
    >`
      SELECT
        c.id AS client_id,
        c.name AS client_name,
        COALESCE(SUM(i.amount_paid), 0)::float AS revenue,
        COUNT(*)::int AS invoice_count
      FROM invoices i
      JOIN clients c ON c.id = i.client_id
      WHERE i.user_id = ${userId}::uuid
        AND i.status <> 'cancelled'
        AND i.created_at >= ${from}::date
        AND i.created_at <  ${to}::date + interval '1 day'
      GROUP BY c.id, c.name
      ORDER BY revenue DESC
      LIMIT 50
    `;
    return rows.map((r) => ({
      clientId: r.client_id,
      clientName: r.client_name,
      revenue: r.revenue,
      invoiceCount: r.invoice_count,
    }));
  }

  // How long has each unpaid invoice been overdue? Bucketed for a quick view.
  async agedReceivables(userId: string) {
    const rows = await this.prisma.$queryRaw<
      Array<{ bucket: string; total: number; invoice_count: number }>
    >`
      SELECT
        CASE
          WHEN due_date IS NULL OR due_date >= CURRENT_DATE THEN 'current'
          WHEN CURRENT_DATE - due_date BETWEEN 1 AND 30 THEN '1-30'
          WHEN CURRENT_DATE - due_date BETWEEN 31 AND 60 THEN '31-60'
          WHEN CURRENT_DATE - due_date BETWEEN 61 AND 90 THEN '61-90'
          ELSE '90+'
        END AS bucket,
        COALESCE(SUM(total_amount - amount_paid), 0)::float AS total,
        COUNT(*)::int AS invoice_count
      FROM invoices
      WHERE user_id = ${userId}::uuid
        AND status IN ('sent', 'viewed', 'overdue')
      GROUP BY bucket
    `;
    // Always return the full set of buckets, in display order, even if empty.
    const order = ['current', '1-30', '31-60', '61-90', '90+'] as const;
    const byBucket = new Map(rows.map((r) => [r.bucket, r]));
    return order.map((b) => ({
      bucket: b,
      total: byBucket.get(b)?.total ?? 0,
      invoiceCount: byBucket.get(b)?.invoice_count ?? 0,
    }));
  }

  // Tax collected per month (accrual basis: based on issue date, regardless
  // of whether the invoice was paid). Drafts and cancelled are excluded.
  async taxByMonth(userId: string, range: RangeFilters) {
    const { from, to } = this.normalizeRange(range, 12);
    const rows = await this.prisma.$queryRaw<
      Array<{ month: Date; tax: number; subtotal: number }>
    >`
      SELECT
        DATE_TRUNC('month', created_at) AS month,
        COALESCE(SUM(tax_amount), 0)::float AS tax,
        COALESCE(SUM(subtotal - discount_amount), 0)::float AS subtotal
      FROM invoices
      WHERE user_id = ${userId}::uuid
        AND status NOT IN ('draft', 'cancelled')
        AND created_at >= ${from}::date
        AND created_at <  ${to}::date + interval '1 day'
      GROUP BY 1
      ORDER BY 1 ASC
    `;
    return rows.map((r) => ({
      month: new Date(r.month).toISOString().slice(0, 10),
      taxableBase: r.subtotal,
      tax: r.tax,
    }));
  }

  private normalizeRange(range: RangeFilters, defaultMonths: number) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const defaultFrom = new Date(today);
    defaultFrom.setUTCMonth(defaultFrom.getUTCMonth() - defaultMonths);

    const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

    return {
      from: range.from && isYmd(range.from)
        ? range.from
        : defaultFrom.toISOString().slice(0, 10),
      to: range.to && isYmd(range.to)
        ? range.to
        : today.toISOString().slice(0, 10),
    };
  }
}
