import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InvoiceEventType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { PushService } from '../push/push.service';
import { localTodayAsUtcMidnight } from '../../common/dates';

@Injectable()
export class InvoiceOverdueCron {
  private readonly logger = new Logger(InvoiceOverdueCron.name);

  constructor(
    private prisma: PrismaService,
    private webhooks: WebhooksService,
    private push: PushService,
  ) {}

  // Runs every day at 00:05 server time. Finds invoices that are past their
  // due date and still owing (sent or viewed) and flips them to `overdue`,
  // logging an event so the activity log shows what happened.
  @Cron(CronExpression.EVERY_DAY_AT_1AM, { timeZone: process.env.TZ ?? 'UTC' })
  async markOverdue() {
    const today = localTodayAsUtcMidnight();

    const candidates = await this.prisma.invoice.findMany({
      where: {
        status: { in: ['sent', 'viewed'] },
        dueDate: { lt: today, not: null },
      },
      select: { id: true, userId: true, status: true, invoiceNumber: true },
    });

    if (candidates.length === 0) {
      this.logger.debug('Overdue cron: nothing to flag.');
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      for (const inv of candidates) {
        await tx.invoice.update({
          where: { id: inv.id },
          data: { status: 'overdue' },
        });
        await tx.invoiceEvent.create({
          data: {
            invoiceId: inv.id,
            type: InvoiceEventType.status_changed,
            actor: 'system',
            payload: { from: inv.status, to: 'overdue', reason: 'past_due' },
          },
        });
      }
    });

    // Fire webhooks + pushes per-invoice after the transaction commits.
    for (const inv of candidates) {
      this.webhooks.dispatch(inv.userId, 'invoice.overdue', {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        from: inv.status,
        to: 'overdue',
      });
      this.push.dispatch(inv.userId, {
        title: 'Invoice overdue',
        body: `${inv.invoiceNumber} is now past its due date.`,
        data: { invoiceId: inv.id },
      });
    }

    this.logger.log(
      `Overdue cron: flagged ${candidates.length} invoice(s) as overdue.`,
    );
  }
}
