import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { InvoiceEventType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { InvoicePdfService } from '../invoices/invoice-pdf.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { PushService } from '../push/push.service';

@Controller('public/invoices')
export class PublicController {
  constructor(
    private prisma: PrismaService,
    private pdf: InvoicePdfService,
    private webhooks: WebhooksService,
    private push: PushService,
  ) {}

  @Get(':token')
  async viewInvoice(
    @Param('token') token: string,
    @Res() res: Response,
  ) {
    const invoice = await this.findByToken(token);
    await this.recordViewIfFirstTime(invoice);

    const html = this.renderInvoiceHtml(invoice);
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
  }

  @Get(':token/pdf')
  async getPdf(
    @Param('token') token: string,
    @Res() res: Response,
  ) {
    const invoice = await this.findByToken(token);
    const buffer = await this.pdf.render(invoice);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="invoice-${invoice.invoiceNumber}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  private async findByToken(token: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { publicToken: token },
      include: {
        client: { select: { id: true, name: true, email: true } },
        items: { orderBy: { position: 'asc' } },
        user: {
          select: {
            name: true,
            email: true,
            currency: true,
            logoUrl: true,
            brandColor: true,
          },
        },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  // Flip status sent -> viewed and emit a `viewed` event the first time
  // someone opens the public link. Subsequent views don't emit (avoids spam).
  private async recordViewIfFirstTime(
    invoice: { id: string; userId: string; status: string; invoiceNumber: string },
  ) {
    if (invoice.status !== 'sent') return;

    const flipped = await this.prisma.$transaction(async (tx) => {
      // Re-check inside the transaction to avoid double-emitting on race.
      const fresh = await tx.invoice.findUnique({
        where: { id: invoice.id },
        select: { status: true },
      });
      if (fresh?.status !== 'sent') return false;

      await tx.invoice.update({
        where: { id: invoice.id },
        data: { status: 'viewed' },
      });
      await tx.invoiceEvent.create({
        data: {
          invoiceId: invoice.id,
          type: InvoiceEventType.viewed,
          actor: 'system',
          payload: { source: 'public_link' },
        },
      });
      await tx.invoiceEvent.create({
        data: {
          invoiceId: invoice.id,
          type: InvoiceEventType.status_changed,
          actor: 'system',
          payload: { from: 'sent', to: 'viewed', reason: 'public_link_opened' },
        },
      });
      return true;
    });

    if (flipped) {
      // Fire after commit. The view came in unauthenticated; the invoice's
      // owner is who gets the webhook (their app, their notification target).
      this.webhooks.dispatch(invoice.userId, 'invoice.viewed', {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        source: 'public_link',
      });
      this.webhooks.dispatch(invoice.userId, 'invoice.status_changed', {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        from: 'sent',
        to: 'viewed',
      });
      this.push.dispatch(invoice.userId, {
        title: 'Invoice viewed',
        body: `Your client opened ${invoice.invoiceNumber}.`,
        data: { invoiceId: invoice.id },
      });
    }
  }

  private renderInvoiceHtml(invoice: any): string {
    const accent = this.normalizeColor(invoice.user.brandColor) ?? '#1976d2';
    const currency = invoice.currency ?? invoice.user.currency;
    const logoUrl = invoice.user.logoUrl
      ? `${process.env.PUBLIC_BASE_URL ?? ''}${invoice.user.logoUrl}`
      : null;

    const items = invoice.items
      .map((it: any) => `
        <tr>
          <td style="padding:10px 8px;border-bottom:1px solid #eee;">${escape(it.itemName)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;">${fmt(it.quantity)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;">${currency} ${fmt(it.price)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;font-weight:600;">${currency} ${fmt(it.total)}</td>
        </tr>`)
      .join('');

    const discountRow =
      invoice.discountType !== 'none' && parseFloat(String(invoice.discountAmount)) > 0
        ? `<tr><td style="text-align:right;color:#666;padding:4px 8px;">${
            invoice.discountType === 'percentage' ? `Discount (${fmt(invoice.discountValue)}%)` : 'Discount'
          }</td><td style="text-align:right;padding:4px 8px;">- ${currency} ${fmt(invoice.discountAmount)}</td></tr>`
        : '';
    const taxRow =
      parseFloat(String(invoice.taxRate)) > 0
        ? `<tr><td style="text-align:right;color:#666;padding:4px 8px;">Tax (${fmt(invoice.taxRate)}%)</td>
            <td style="text-align:right;padding:4px 8px;">${currency} ${fmt(invoice.taxAmount)}</td></tr>`
        : '';

    const termsBlock = invoice.terms
      ? `<div style="margin-top:24px;padding-top:16px;border-top:1px solid #eee;">
          <div style="font-size:12px;color:#888;letter-spacing:0.5px;">TERMS</div>
          <div style="margin-top:6px;color:#333;">${escape(invoice.terms)}</div>
        </div>`
      : '';
    const notesBlock = invoice.notes
      ? `<div style="margin-top:16px;">
          <div style="font-size:12px;color:#888;letter-spacing:0.5px;">NOTES</div>
          <div style="margin-top:6px;color:#333;">${escape(invoice.notes)}</div>
        </div>`
      : '';

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Invoice ${escape(invoice.invoiceNumber)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#f5f5f7; margin:0; padding:24px; color:#333; }
  .card { max-width: 720px; margin: 0 auto; background:#fff; border-radius:8px; overflow:hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.06); }
  .head { background:${accent}; color:#fff; padding:24px; display:flex; align-items:center; justify-content:space-between; }
  .head .num { font-size:24px; font-weight:700; }
  .head .label { font-size:12px; opacity:0.9; letter-spacing:0.5px; }
  .head img { max-height:48px; max-width:140px; background:#fff; padding:4px 8px; border-radius:4px; }
  .body { padding:24px; }
  .parties { display:flex; gap:32px; margin-bottom:24px; flex-wrap:wrap; }
  .party { flex:1; min-width:180px; }
  .party .label { font-size:12px; color:#888; letter-spacing:0.5px; }
  .party .name { font-size:16px; font-weight:600; margin-top:4px; }
  table { width:100%; border-collapse:collapse; margin-top:16px; }
  th { text-align:left; padding:8px; font-size:12px; color:#888; letter-spacing:0.5px; border-bottom:2px solid #eee; }
  th.right { text-align:right; }
  .totals { margin-top:16px; width:100%; }
  .totals td { font-size:14px; }
  .grand { font-size:18px; font-weight:700; border-top:2px solid #eee; padding-top:12px !important; }
  .download { margin-top:24px; text-align:center; }
  .download a { display:inline-block; background:${accent}; color:#fff; text-decoration:none; padding:12px 24px; border-radius:6px; font-weight:600; }
  .meta { font-size:13px; color:#666; margin-top:4px; }
  .status-pill { display:inline-block; padding:4px 10px; border-radius:12px; font-size:11px; font-weight:600; text-transform:uppercase; background:rgba(255,255,255,0.2); }
</style>
</head>
<body>
  <div class="card">
    <div class="head">
      <div>
        <div class="label">INVOICE <span class="status-pill">${escape(invoice.status)}</span></div>
        <div class="num">#${escape(invoice.invoiceNumber)}</div>
      </div>
      ${logoUrl ? `<img src="${logoUrl}" alt="logo" />` : ''}
    </div>
    <div class="body">
      <div class="parties">
        <div class="party">
          <div class="label">FROM</div>
          <div class="name">${escape(invoice.user.name)}</div>
          <div class="meta">${escape(invoice.user.email)}</div>
        </div>
        <div class="party">
          <div class="label">BILL TO</div>
          <div class="name">${escape(invoice.client.name)}</div>
          ${invoice.client.email ? `<div class="meta">${escape(invoice.client.email)}</div>` : ''}
        </div>
        <div class="party">
          <div class="label">ISSUED</div>
          <div class="meta">${new Date(invoice.createdAt).toISOString().slice(0, 10)}</div>
          ${invoice.dueDate ? `<div class="label" style="margin-top:8px;">DUE</div><div class="meta">${new Date(invoice.dueDate).toISOString().slice(0, 10)}</div>` : ''}
        </div>
      </div>

      <table>
        <thead><tr>
          <th>Item</th><th class="right">Qty</th><th class="right">Price</th><th class="right">Total</th>
        </tr></thead>
        <tbody>${items}</tbody>
      </table>

      <table class="totals">
        <tr><td style="text-align:right;color:#666;padding:4px 8px;">Subtotal</td>
            <td style="text-align:right;padding:4px 8px;width:140px;">${currency} ${fmt(invoice.subtotal)}</td></tr>
        ${discountRow}
        ${taxRow}
        <tr><td class="grand" style="text-align:right;padding:12px 8px;">TOTAL</td>
            <td class="grand" style="text-align:right;padding:12px 8px;">${currency} ${fmt(invoice.totalAmount)}</td></tr>
      </table>

      ${termsBlock}
      ${notesBlock}

      <div class="download">
        <a href="/public/invoices/${escape(invoice.publicToken)}/pdf">Download PDF</a>
      </div>
    </div>
  </div>
</body>
</html>`;
  }

  private normalizeColor(hex: string | null): string | null {
    if (!hex) return null;
    return /^#?[0-9A-Fa-f]{6}$/.test(hex)
      ? (hex.startsWith('#') ? hex : `#${hex}`)
      : null;
  }
}

// Tiny helpers — kept module-private.
function escape(s: string | number | null | undefined): string {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmt(value: any): string {
  const n = typeof value === 'object' && value?.toNumber ? value.toNumber() : Number(value);
  if (Number.isNaN(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
