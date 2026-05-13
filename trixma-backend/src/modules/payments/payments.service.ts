import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceEventType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { PushService } from '../push/push.service';
import { CreatePaymentDto } from './dto/create-payment.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    private webhooks: WebhooksService,
    private push: PushService,
  ) {}

  async list(userId: string, invoiceId: string) {
    await this.assertInvoiceOwned(userId, invoiceId);
    return this.prisma.payment.findMany({
      where: { invoiceId },
      orderBy: { paidAt: 'desc' },
    });
  }

  async record(userId: string, invoiceId: string, dto: CreatePaymentDto) {
    const invoice = await this.assertInvoiceOwned(userId, invoiceId);

    if (invoice.status === 'cancelled') {
      throw new BadRequestException(
        'Cannot record a payment on a cancelled invoice.',
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          invoiceId,
          amount: dto.amount,
          paidAt: new Date(dto.paidAt),
          method: dto.method,
          notes: dto.notes,
        },
      });

      const newPaid = invoice.amountPaid.add(new Prisma.Decimal(dto.amount));
      const fullyPaidNow = newPaid.gte(invoice.totalAmount);
      const becamePaid = fullyPaidNow && invoice.status !== 'paid';

      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          amountPaid: newPaid,
          ...(becamePaid && { status: 'paid' }),
        },
      });

      await tx.invoiceEvent.create({
        data: {
          invoiceId,
          type: InvoiceEventType.payment_recorded,
          actor: 'user',
          payload: {
            paymentId: payment.id,
            amount: dto.amount,
            method: dto.method ?? null,
            paidAt: dto.paidAt,
          },
        },
      });
      if (becamePaid) {
        await tx.invoiceEvent.create({
          data: {
            invoiceId,
            type: InvoiceEventType.status_changed,
            actor: 'user',
            payload: { from: invoice.status, to: 'paid', reason: 'fully_paid' },
          },
        });
      }

      return { payment, becamePaid };
    });

    // Fire after commit so subscribers see the persisted state.
    this.webhooks.dispatch(userId, 'payment.recorded', {
      invoiceId,
      paymentId: result.payment.id,
      amount: dto.amount,
      method: dto.method ?? null,
      paidAt: dto.paidAt,
    });
    this.push.dispatch(userId, {
      title: 'Payment recorded',
      body: `${dto.amount} on ${invoice.invoiceNumber}${dto.method ? ` (${dto.method})` : ''}.`,
      data: { invoiceId },
    });
    if (result.becamePaid) {
      this.webhooks.dispatch(userId, 'invoice.paid', {
        id: invoiceId,
        invoiceNumber: invoice.invoiceNumber,
        from: invoice.status,
        to: 'paid',
        reason: 'fully_paid',
      });
      this.webhooks.dispatch(userId, 'invoice.status_changed', {
        id: invoiceId,
        invoiceNumber: invoice.invoiceNumber,
        from: invoice.status,
        to: 'paid',
      });
      this.push.dispatch(userId, {
        title: 'Invoice fully paid',
        body: `${invoice.invoiceNumber} is now paid in full.`,
        data: { invoiceId },
      });
    }

    return result.payment;
  }

  async remove(userId: string, invoiceId: string, paymentId: string) {
    const invoice = await this.assertInvoiceOwned(userId, invoiceId);
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, invoiceId },
    });
    if (!payment) throw new NotFoundException('Payment not found');

    return this.prisma.$transaction(async (tx) => {
      await tx.payment.delete({ where: { id: paymentId } });

      const newPaid = invoice.amountPaid.sub(payment.amount);
      const droppedBelowTotal = newPaid.lt(invoice.totalAmount);
      // If we were "paid" and now aren't, revert to "sent" (we can't know if
      // it was draft/viewed/overdue before; "sent" is the safe default).
      const revertingFromPaid = droppedBelowTotal && invoice.status === 'paid';

      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          // Clamp at 0 — avoid storing negative amounts if data drifted.
          amountPaid: newPaid.lt(0) ? new Prisma.Decimal(0) : newPaid,
          ...(revertingFromPaid && { status: 'sent' }),
        },
      });

      await tx.invoiceEvent.create({
        data: {
          invoiceId,
          type: InvoiceEventType.payment_deleted,
          actor: 'user',
          payload: { paymentId, amount: payment.amount.toString() },
        },
      });
      if (revertingFromPaid) {
        await tx.invoiceEvent.create({
          data: {
            invoiceId,
            type: InvoiceEventType.status_changed,
            actor: 'user',
            payload: { from: 'paid', to: 'sent', reason: 'payment_deleted' },
          },
        });
      }

      return { id: paymentId };
    });
  }

  // Verifies the invoice exists and belongs to the user. Returns the loaded
  // invoice so callers can use amountPaid / totalAmount / status.
  private async assertInvoiceOwned(userId: string, invoiceId: string) {
    const inv = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, userId },
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    return inv;
  }
}
