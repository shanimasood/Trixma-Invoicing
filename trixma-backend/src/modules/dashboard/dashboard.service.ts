import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getOverview(userId: string) {
    // "Outstanding" = total billed minus already-paid amount, only for invoices
    // that are sent / viewed / overdue. Drafts and cancelled excluded.
    const OUTSTANDING_STATUSES = ['sent', 'viewed', 'overdue'] as const;

    const [
      totalAgg,
      paidAgg,
      outstandingAgg,
      overdueCount,
      invoiceCount,
      clientCount,
      recentInvoices,
    ] = await Promise.all([
      this.prisma.invoice.aggregate({
        where: { userId, status: { not: 'cancelled' } },
        _sum: { totalAmount: true },
      }),
      this.prisma.invoice.aggregate({
        where: { userId },
        // Sum across ALL invoices' amount_paid — captures partial payments
        // on still-open invoices too.
        _sum: { amountPaid: true },
      }),
      // Outstanding needs `total - paid` per row, then sum. Prisma's aggregate
      // can't subtract; do two sums and subtract in JS.
      this.prisma.invoice.aggregate({
        where: { userId, status: { in: [...OUTSTANDING_STATUSES] } },
        _sum: { totalAmount: true, amountPaid: true },
      }),
      this.prisma.invoice.count({
        where: { userId, status: 'overdue' },
      }),
      this.prisma.invoice.count({ where: { userId } }),
      this.prisma.client.count({ where: { userId } }),
      this.prisma.invoice.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { client: { select: { id: true, name: true } } },
      }),
    ]);

    const outstandingTotal = outstandingAgg._sum?.totalAmount ?? new Prisma.Decimal(0);
    const outstandingPaid = outstandingAgg._sum?.amountPaid ?? new Prisma.Decimal(0);
    const outstanding = outstandingTotal.sub(outstandingPaid);

    return {
      totalInvoiced: totalAgg._sum?.totalAmount ?? '0',
      totalPaid: paidAgg._sum?.amountPaid ?? '0',
      totalOutstanding: outstanding.toString(),
      overdueCount,
      invoiceCount,
      clientCount,
      recentInvoices,
    };
  }
}
