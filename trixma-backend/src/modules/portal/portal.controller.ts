import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { PortalService } from './portal.service';
import { PortalGuard } from './portal.guard';
import { InvoicePdfService } from '../invoices/invoice-pdf.service';

const COOKIE = 'trixma_portal';

@Controller('portal')
export class PortalController {
  constructor(
    private portal: PortalService,
    private pdf: InvoicePdfService,
  ) {}

  @Get()
  index(@Res() res: Response) {
    res.redirect(302, '/portal/login');
  }

  // Setup form (after invitation link click)
  @Get('setup/:token')
  async showSetup(@Param('token') token: string, @Res() res: Response) {
    const client = await this.portal.findByInviteToken(token);
    if (!client) {
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.end(renderShell(
        'Invitation expired',
        `<p>This setup link is no longer valid. Please ask your invoice issuer to send a new invitation.</p>`,
      ));
      return;
    }
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.end(renderShell(
      `Welcome ${escape(client.name.split(' ')[0])}`,
      `<form method="POST" action="/portal/setup/${escape(token)}">
        <p>Set a password (at least 8 characters) to access your invoice portal.</p>
        <label>Password<input name="password" type="password" required minlength="8" /></label>
        <button type="submit">Set password</button>
      </form>`,
    ));
  }

  @Post('setup/:token')
  async submitSetup(
    @Param('token') token: string,
    @Body() body: { password?: string },
    @Res() res: Response,
  ) {
    if (!body?.password) throw new BadRequestException('Password is required.');
    try {
      await this.portal.completeSetup(token, body.password);
    } catch (e) {
      const msg = (e as Error).message;
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.end(renderShell('Could not set password', `<p>${escape(msg)}</p><p><a href="/portal/login">Go to login</a></p>`));
      return;
    }
    res.redirect(302, '/portal/login?just-set=1');
  }

  // Login form + handler
  @Get('login')
  showLogin(@Req() req: Request, @Res() res: Response) {
    const justSet = req.query['just-set'] === '1';
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.end(renderShell(
      'Sign in',
      `${justSet ? '<p style="background:#e6f4ea;padding:12px;border-radius:6px;">Password set. Please log in.</p>' : ''}
      <form method="POST" action="/portal/login">
        <label>Email<input name="email" type="email" required autocomplete="email" /></label>
        <label>Password<input name="password" type="password" required autocomplete="current-password" /></label>
        <button type="submit">Sign in</button>
      </form>`,
    ));
  }

  @Post('login')
  async submitLogin(
    @Body() body: { email?: string; password?: string },
    @Res() res: Response,
  ) {
    if (!body?.email || !body?.password) {
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.end(renderShell('Sign in', `<p style="color:#b3261e">Enter your email and password.</p><p><a href="/portal/login">Try again</a></p>`));
      return;
    }
    try {
      const token = await this.portal.login(body.email, body.password);
      res.cookie(COOKIE, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.redirect(302, '/portal/dashboard');
    } catch {
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.end(renderShell('Sign in', `<p style="color:#b3261e">Invalid email or password.</p><p><a href="/portal/login">Try again</a></p>`));
    }
  }

  @Post('logout')
  @HttpCode(302)
  logout(@Res() res: Response) {
    res.clearCookie(COOKIE);
    res.redirect(302, '/portal/login');
  }

  @Get('dashboard')
  @UseGuards(PortalGuard)
  async dashboard(@Req() req: Request, @Res() res: Response) {
    const client = req.portalClient!;
    const invoices = await this.portal.listClientInvoices(client.id);
    const open = invoices.filter((i) => ['sent', 'viewed', 'overdue'].includes(i.status));
    const openTotal = open.reduce(
      (s, i) => s + parseFloat(i.totalAmount.toString()) - parseFloat(i.amountPaid.toString()),
      0,
    );

    res.set('Content-Type', 'text/html; charset=utf-8');
    res.end(renderShell(
      `Hi ${escape(client.name.split(' ')[0])}`,
      `<p>${invoices.length} invoice${invoices.length === 1 ? '' : 's'} · ${open.length} open · outstanding ${openTotal.toFixed(2)}</p>
      <p style="margin-top:24px;"><a href="/portal/invoices">View all invoices →</a></p>`,
      { showLogout: true },
    ));
  }

  @Get('invoices')
  @UseGuards(PortalGuard)
  async listInvoices(@Req() req: Request, @Res() res: Response) {
    const client = req.portalClient!;
    const invoices = await this.portal.listClientInvoices(client.id);
    const rows = invoices.length === 0
      ? `<p>No invoices yet.</p>`
      : `<table style="width:100%;border-collapse:collapse;">
          <thead><tr>
            <th style="text-align:left;padding:8px;border-bottom:2px solid #eee;">Number</th>
            <th style="text-align:left;padding:8px;border-bottom:2px solid #eee;">Date</th>
            <th style="text-align:right;padding:8px;border-bottom:2px solid #eee;">Total</th>
            <th style="text-align:right;padding:8px;border-bottom:2px solid #eee;">Balance</th>
            <th style="text-align:left;padding:8px;border-bottom:2px solid #eee;">Status</th>
          </tr></thead>
          <tbody>
          ${invoices.map((i) => {
            const total = parseFloat(i.totalAmount.toString());
            const paid = parseFloat(i.amountPaid.toString());
            const balance = total - paid;
            return `<tr>
              <td style="padding:8px;border-bottom:1px solid #eee;"><a href="/portal/invoices/${escape(i.id)}">${escape(i.invoiceNumber)}</a></td>
              <td style="padding:8px;border-bottom:1px solid #eee;">${new Date(i.createdAt).toISOString().slice(0, 10)}</td>
              <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${total.toFixed(2)}</td>
              <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${balance.toFixed(2)}</td>
              <td style="padding:8px;border-bottom:1px solid #eee;">${escape(i.status)}</td>
            </tr>`;
          }).join('')}
          </tbody>
        </table>`;

    res.set('Content-Type', 'text/html; charset=utf-8');
    res.end(renderShell('Your invoices', rows, { showLogout: true }));
  }

  @Get('invoices/:id')
  @UseGuards(PortalGuard)
  async invoiceDetail(
    @Req() req: Request,
    @Res() res: Response,
    @Param('id') id: string,
  ) {
    const invoice = await this.portal.getClientInvoice(req.portalClient!.id, id);
    if (!invoice) {
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.end(renderShell('Not found', `<p>Invoice not found.</p>`, { showLogout: true }));
      return;
    }

    const accent = brandAccent(invoice.user.brandColor) ?? '#1976d2';
    const currency = invoice.currency ?? invoice.user.currency;
    const items = invoice.items
      .map((it) => `
        <tr>
          <td style="padding:10px 8px;border-bottom:1px solid #eee;">${escape(it.itemName)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;">${fmt(it.quantity)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;">${currency} ${fmt(it.price)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;font-weight:600;">${currency} ${fmt(it.total)}</td>
        </tr>`)
      .join('');
    const total = parseFloat(invoice.totalAmount.toString());
    const paid = parseFloat(invoice.amountPaid.toString());
    const balance = total - paid;

    res.set('Content-Type', 'text/html; charset=utf-8');
    res.end(renderShell(
      `Invoice #${escape(invoice.invoiceNumber)}`,
      `<div style="background:${accent};color:#fff;padding:16px;border-radius:6px;margin-bottom:16px;">
        <div style="font-size:14px;opacity:0.9;">${escape(invoice.user.name)}</div>
        <div style="font-size:22px;font-weight:700;margin-top:4px;">#${escape(invoice.invoiceNumber)}</div>
        <div style="font-size:12px;opacity:0.85;margin-top:4px;">Status: ${escape(invoice.status)}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;">
        <thead><tr>
          <th style="text-align:left;padding:8px;font-size:12px;color:#888;">Item</th>
          <th style="text-align:right;padding:8px;font-size:12px;color:#888;">Qty</th>
          <th style="text-align:right;padding:8px;font-size:12px;color:#888;">Price</th>
          <th style="text-align:right;padding:8px;font-size:12px;color:#888;">Total</th>
        </tr></thead>
        <tbody>${items}</tbody>
      </table>
      <table style="margin-top:16px;width:100%;">
        <tr><td style="text-align:right;color:#666;padding:4px 8px;">Subtotal</td>
            <td style="text-align:right;padding:4px 8px;width:140px;">${currency} ${fmt(invoice.subtotal)}</td></tr>
        ${parseFloat(invoice.taxRate.toString()) > 0
          ? `<tr><td style="text-align:right;color:#666;padding:4px 8px;">Tax (${fmt(invoice.taxRate)}%)</td>
                <td style="text-align:right;padding:4px 8px;">${currency} ${fmt(invoice.taxAmount)}</td></tr>`
          : ''}
        <tr><td style="text-align:right;font-weight:700;padding:12px 8px;border-top:2px solid #eee;">TOTAL</td>
            <td style="text-align:right;font-weight:700;padding:12px 8px;border-top:2px solid #eee;">${currency} ${fmt(invoice.totalAmount)}</td></tr>
        ${paid > 0 ? `<tr><td style="text-align:right;color:#666;padding:4px 8px;">Paid</td>
                          <td style="text-align:right;padding:4px 8px;">- ${currency} ${paid.toFixed(2)}</td></tr>
                      <tr><td style="text-align:right;font-weight:700;padding:12px 8px;">${balance > 0 ? 'Balance due' : 'Fully paid'}</td>
                          <td style="text-align:right;font-weight:700;padding:12px 8px;">${currency} ${balance.toFixed(2)}</td></tr>` : ''}
      </table>
      <p style="margin-top:24px;text-align:center;"><a href="/portal/invoices/${escape(invoice.id)}/pdf" style="display:inline-block;background:${accent};color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;">Download PDF</a></p>
      <p style="margin-top:24px;"><a href="/portal/invoices">← Back to all invoices</a></p>`,
      { showLogout: true },
    ));
  }

  @Get('invoices/:id/pdf')
  @UseGuards(PortalGuard)
  async invoicePdf(
    @Req() req: Request,
    @Res() res: Response,
    @Param('id') id: string,
  ) {
    const invoice = await this.portal.getClientInvoice(req.portalClient!.id, id);
    if (!invoice) {
      res.status(404).end('Not found');
      return;
    }
    const buffer = await this.pdf.render(invoice);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="invoice-${invoice.invoiceNumber}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}

// ----- HTML helpers (module-private) -----

interface ShellOptions {
  showLogout?: boolean;
}

function renderShell(title: string, body: string, opts: ShellOptions = {}): string {
  const logoutForm = opts.showLogout
    ? `<form method="POST" action="/portal/logout" style="margin:0;">
        <button type="submit" style="background:none;border:none;color:#666;text-decoration:underline;cursor:pointer;font-size:13px;">Sign out</button>
      </form>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escape(title)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#f5f5f7; margin:0; padding:24px; color:#333; }
  .card { max-width: 720px; margin: 0 auto; background:#fff; border-radius:8px; box-shadow: 0 2px 12px rgba(0,0,0,0.06); padding:24px; }
  .top { display:flex; justify-content:space-between; align-items:baseline; margin-bottom:16px; }
  h1 { font-size:20px; margin:0; }
  label { display:block; margin:12px 0 6px 0; font-size:13px; color:#555; }
  input { width:100%; padding:10px; border:1px solid #ccc; border-radius:6px; font-size:15px; box-sizing:border-box; }
  button { margin-top:16px; padding:12px 24px; background:#1976d2; color:#fff; border:none; border-radius:6px; font-size:15px; font-weight:600; cursor:pointer; }
  a { color:#1976d2; }
  table { width:100%; border-collapse:collapse; }
</style>
</head>
<body>
  <div class="card">
    <div class="top">
      <h1>${escape(title)}</h1>
      ${logoutForm}
    </div>
    ${body}
  </div>
</body>
</html>`;
}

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

function brandAccent(hex: string | null): string | null {
  if (!hex) return null;
  return /^#?[0-9A-Fa-f]{6}$/.test(hex) ? (hex.startsWith('#') ? hex : `#${hex}`) : null;
}
