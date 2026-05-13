import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DiscountType, DocumentType, InvoiceEventType, Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoiceItemDto } from './dto/invoice-item.dto';
import { InvoicePdfService } from './invoice-pdf.service';
import { MailService } from '../mail/mail.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { PushService } from '../push/push.service';

interface ComputedTotals {
  subtotal: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
}

interface ComputedItem extends InvoiceItemDto {
  total: Prisma.Decimal;
}

@Injectable()
export class InvoicesService {
  constructor(
    private prisma: PrismaService,
    private pdf: InvoicePdfService,
    private mail: MailService,
    private config: ConfigService,
    private webhooks: WebhooksService,
    private push: PushService,
  ) {}

  async create(userId: string, dto: CreateInvoiceDto) {
    await this.assertClientOwned(userId, dto.clientId);

    const itemsWithTotals = this.computeItemTotals(dto.items);
    const totals = this.computeTotals(
      itemsWithTotals,
      dto.discountType ?? DiscountType.none,
      dto.discountValue ?? 0,
      dto.taxRate ?? 0,
    );

    try {
      const invoice = await this.prisma.$transaction(async (tx) => {
        // Auto-generate invoice number if the user didn't supply one.
        // Atomically increment the per-client sequence so concurrent creates
        // can't collide on the same number.
        let invoiceNumber = dto.invoiceNumber;
        const documentType = dto.documentType ?? DocumentType.invoice;
        if (!invoiceNumber) {
          const [user, client] = await Promise.all([
            tx.user.findUniqueOrThrow({
              where: { id: userId },
              select: { invoicePrefix: true },
            }),
            tx.client.update({
              where: { id: dto.clientId },
              data: { nextInvoiceSeq: { increment: 1 } },
              select: { name: true, code: true, nextInvoiceSeq: true },
            }),
          ]);
          invoiceNumber = this.buildInvoiceNumber(
            this.prefixForType(documentType, user.invoicePrefix),
            client.code ?? this.deriveClientCode(client.name),
            client.nextInvoiceSeq,
          );
        }

        const invoice = await tx.invoice.create({
          data: {
            userId,
            clientId: dto.clientId,
            documentType,
            invoiceNumber,
            status: dto.status,
            dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
            discountType: dto.discountType ?? DiscountType.none,
            discountValue: dto.discountValue ?? 0,
            taxRate: dto.taxRate ?? 0,
            terms: dto.terms,
            notes: dto.notes,
            currency: dto.currency ?? null,
            ...totals,
            items: {
              create: itemsWithTotals.map((item, idx) => ({
                itemName: item.itemName,
                quantity: item.quantity,
                price: item.price,
                total: item.total,
                position: item.position ?? idx,
              })),
            },
          },
          include: { items: { orderBy: { position: 'asc' } } },
        });

        await tx.invoiceEvent.create({
          data: {
            invoiceId: invoice.id,
            type: InvoiceEventType.created,
            actor: 'user',
            payload: {
              status: invoice.status,
              invoiceNumber: invoice.invoiceNumber,
            },
          },
        });

        return invoice;
      });
      // Fire after commit (so consumers see the persisted state).
      this.webhooks.dispatch(userId, 'invoice.created', {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        status: invoice.status,
        totalAmount: invoice.totalAmount.toString(),
        documentType: invoice.documentType,
      });
      return invoice;
    } catch (e) {
      this.handleUniqueConflict(e);
      throw e;
    }
  }

  // PURE preview — does NOT increment the sequence. Used by the form to show
  // what the next number will look like before the user saves.
  async previewNextInvoiceNumber(
    userId: string,
    clientId: string,
    documentType: DocumentType = DocumentType.invoice,
  ) {
    await this.assertClientOwned(userId, clientId);
    const [user, client] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { invoicePrefix: true },
      }),
      this.prisma.client.findUniqueOrThrow({
        where: { id: clientId },
        select: { name: true, code: true, nextInvoiceSeq: true },
      }),
    ]);
    return {
      invoiceNumber: this.buildInvoiceNumber(
        this.prefixForType(documentType, user.invoicePrefix),
        client.code ?? this.deriveClientCode(client.name),
        client.nextInvoiceSeq + 1,
      ),
    };
  }

  private buildInvoiceNumber(prefix: string, code: string, seq: number) {
    const padded = String(seq).padStart(4, '0');
    return `${prefix}-${code}-${padded}`;
  }

  // Estimates and credit notes get fixed prefixes ("EST", "CN") so they're
  // visually distinct from invoices without forcing the user to set them.
  private prefixForType(type: DocumentType, userInvoicePrefix: string): string {
    switch (type) {
      case DocumentType.estimate: return 'EST';
      case DocumentType.credit_note: return 'CN';
      case DocumentType.invoice:
      default: return userInvoicePrefix;
    }
  }

  // "Acme Corp" -> "AC", "Pizza Hut Restaurant" -> "PHR",
  // "Single" -> "SINGL", "123 Plumbing" -> "123P"
  private deriveClientCode(name: string): string {
    const cleaned = name.trim();
    const words = cleaned.split(/\s+/).filter(Boolean);
    let raw: string;
    if (words.length >= 2) {
      raw = words.map((w) => w.charAt(0)).join('');
    } else {
      raw = cleaned.slice(0, 6);
    }
    const sanitized = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return sanitized.slice(0, 10) || 'CLIENT';
  }

  list(
    userId: string,
    filters: {
      status?: string;
      clientId?: string;
      documentType?: string;
      search?: string;
      fromDate?: string;
      toDate?: string;
      minAmount?: number;
      maxAmount?: number;
    },
  ) {
    const dateRange: Prisma.DateTimeFilter = {};
    if (filters.fromDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.fromDate)) {
      dateRange.gte = new Date(filters.fromDate);
    }
    if (filters.toDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.toDate)) {
      // Inclusive end-of-day so an invoice issued at 23:59 still matches.
      const end = new Date(filters.toDate);
      end.setUTCHours(23, 59, 59, 999);
      dateRange.lte = end;
    }

    const amountRange: Prisma.DecimalFilter = {};
    if (filters.minAmount !== undefined) amountRange.gte = filters.minAmount;
    if (filters.maxAmount !== undefined) amountRange.lte = filters.maxAmount;

    const search = filters.search?.trim();
    const searchClause: Prisma.InvoiceWhereInput | undefined = search
      ? {
          OR: [
            { invoiceNumber: { contains: search, mode: 'insensitive' } },
            { notes: { contains: search, mode: 'insensitive' } },
            { client: { name: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : undefined;

    return this.prisma.invoice.findMany({
      where: {
        userId,
        ...(filters.status ? { status: filters.status as any } : {}),
        ...(filters.clientId ? { clientId: filters.clientId } : {}),
        ...(filters.documentType
          ? { documentType: filters.documentType as any }
          : {}),
        ...(Object.keys(dateRange).length > 0 ? { createdAt: dateRange } : {}),
        ...(Object.keys(amountRange).length > 0 ? { totalAmount: amountRange } : {}),
        ...(searchClause ?? {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true } },
      },
    });
  }

  async getOne(userId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, userId },
      include: {
        client: { select: { id: true, name: true, email: true } },
        items: { orderBy: { position: 'asc' } },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  async update(userId: string, id: string, dto: UpdateInvoiceDto) {
    const existing = await this.getOne(userId, id);

    if (dto.clientId) {
      await this.assertClientOwned(userId, dto.clientId);
    }

    const replaceItems = dto.items !== undefined;
    const itemsWithTotals = replaceItems
      ? this.computeItemTotals(dto.items!)
      : existing.items.map((it) => ({
          itemName: it.itemName,
          quantity: it.quantity.toNumber(),
          price: it.price.toNumber(),
          position: it.position,
          total: it.total,
        }));

    // Effective values for totals: incoming dto wins, fall back to existing.
    const discountType = dto.discountType ?? existing.discountType;
    const discountValue =
      dto.discountValue ?? existing.discountValue.toNumber();
    const taxRate = dto.taxRate ?? existing.taxRate.toNumber();

    const totals = this.computeTotals(
      itemsWithTotals,
      discountType,
      discountValue,
      taxRate,
    );

    // Track which non-status fields actually changed so we can log a single
    // `edited` event with the list of changed field names.
    const changedFields: string[] = [];
    const trackIfDifferent = (field: string, incoming: unknown, current: unknown) => {
      if (incoming !== undefined && JSON.stringify(incoming) !== JSON.stringify(current)) {
        changedFields.push(field);
      }
    };
    trackIfDifferent('clientId', dto.clientId, existing.clientId);
    trackIfDifferent('invoiceNumber', dto.invoiceNumber, existing.invoiceNumber);
    trackIfDifferent(
      'dueDate',
      dto.dueDate,
      existing.dueDate ? existing.dueDate.toISOString().slice(0, 10) : undefined,
    );
    trackIfDifferent('discountType', dto.discountType, existing.discountType);
    trackIfDifferent('discountValue', dto.discountValue, existing.discountValue.toNumber());
    trackIfDifferent('taxRate', dto.taxRate, existing.taxRate.toNumber());
    trackIfDifferent('terms', dto.terms, existing.terms ?? undefined);
    trackIfDifferent('notes', dto.notes, existing.notes ?? undefined);
    if (replaceItems) changedFields.push('items');

    const statusChanged = dto.status !== undefined && dto.status !== existing.status;

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        if (replaceItems) {
          await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
        }

        const updated = await tx.invoice.update({
          where: { id },
          data: {
            ...(dto.clientId !== undefined && { clientId: dto.clientId }),
            ...(dto.invoiceNumber !== undefined && {
              invoiceNumber: dto.invoiceNumber,
            }),
            ...(dto.status !== undefined && { status: dto.status }),
            ...(dto.dueDate !== undefined && {
              dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
            }),
            ...(dto.discountType !== undefined && { discountType: dto.discountType }),
            ...(dto.discountValue !== undefined && { discountValue: dto.discountValue }),
            ...(dto.taxRate !== undefined && { taxRate: dto.taxRate }),
            ...(dto.terms !== undefined && { terms: dto.terms }),
            ...(dto.notes !== undefined && { notes: dto.notes }),
            ...(dto.currency !== undefined && { currency: dto.currency }),
            ...totals,
            ...(replaceItems && itemsWithTotals && {
              items: {
                create: itemsWithTotals.map((item, idx) => ({
                  itemName: item.itemName,
                  quantity: item.quantity,
                  price: item.price,
                  total: item.total,
                  position: item.position ?? idx,
                })),
              },
            }),
          },
          include: { items: { orderBy: { position: 'asc' } } },
        });

        if (statusChanged) {
          await tx.invoiceEvent.create({
            data: {
              invoiceId: id,
              type: InvoiceEventType.status_changed,
              actor: 'user',
              payload: { from: existing.status, to: dto.status },
            },
          });
        }
        if (changedFields.length > 0) {
          await tx.invoiceEvent.create({
            data: {
              invoiceId: id,
              type: InvoiceEventType.edited,
              actor: 'user',
              payload: { fields: changedFields },
            },
          });
        }

        return updated;
      });
      if (statusChanged) {
        const payload = {
          id,
          invoiceNumber: updated.invoiceNumber,
          from: existing.status,
          to: updated.status,
          totalAmount: updated.totalAmount.toString(),
        };
        this.webhooks.dispatch(userId, 'invoice.status_changed', payload);
        // Specific event for the new status (so subscribers can listen narrowly).
        this.webhooks.dispatch(userId, `invoice.${updated.status}`, payload);

        // Push only for the meaningful transitions — don't spam the user on
        // every edit/draft tweak.
        if (updated.status === 'paid') {
          this.push.dispatch(userId, {
            title: 'Invoice paid',
            body: `${updated.invoiceNumber} marked paid.`,
            data: { invoiceId: id },
          });
        }
      }
      return updated;
    } catch (e) {
      this.handleUniqueConflict(e);
      throw e;
    }
  }

  listEvents(userId: string, invoiceId: string) {
    return this.prisma.invoiceEvent.findMany({
      where: {
        invoiceId,
        invoice: { userId },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async remove(userId: string, id: string) {
    await this.getOne(userId, id);
    await this.prisma.invoice.delete({ where: { id } });
    return { id };
  }

  async convertEstimateToInvoice(userId: string, id: string) {
    const source = await this.getOne(userId, id);
    if (source.documentType !== DocumentType.estimate) {
      throw new UnprocessableEntityException('Only estimates can be converted.');
    }
    return this.create(userId, {
      clientId: source.clientId,
      documentType: DocumentType.invoice,
      // Omit invoiceNumber so the backend auto-generates a fresh one.
      status: 'draft',
      dueDate: source.dueDate
        ? source.dueDate.toISOString().slice(0, 10)
        : undefined,
      discountType: source.discountType,
      discountValue: source.discountValue.toNumber(),
      taxRate: source.taxRate.toNumber(),
      terms: source.terms ?? undefined,
      notes: source.notes ?? undefined,
      currency: source.currency ?? undefined,
      items: source.items.map((it) => ({
        itemName: it.itemName,
        quantity: it.quantity.toNumber(),
        price: it.price.toNumber(),
        position: it.position,
      })),
    });
  }

  async duplicate(userId: string, id: string) {
    const orig = await this.getOne(userId, id);

    // Find an unused invoice number derived from the original.
    let candidate = `${orig.invoiceNumber}-COPY`;
    let suffix = 2;
    while (
      await this.prisma.invoice.findFirst({
        where: { userId, invoiceNumber: candidate },
        select: { id: true },
      })
    ) {
      candidate = `${orig.invoiceNumber}-COPY-${suffix++}`;
    }

    return this.create(userId, {
      clientId: orig.clientId,
      documentType: orig.documentType,
      invoiceNumber: candidate,
      // Duplicates start fresh — even if the original is paid/cancelled.
      status: 'draft',
      dueDate: orig.dueDate
        ? orig.dueDate.toISOString().slice(0, 10)
        : undefined,
      discountType: orig.discountType,
      discountValue: orig.discountValue.toNumber(),
      taxRate: orig.taxRate.toNumber(),
      terms: orig.terms ?? undefined,
      notes: orig.notes ?? undefined,
      currency: orig.currency ?? undefined,
      items: orig.items.map((it) => ({
        itemName: it.itemName,
        quantity: it.quantity.toNumber(),
        price: it.price.toNumber(),
        position: it.position,
      })),
    });
  }

  async getPdf(userId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, userId },
      include: {
        client: { select: { id: true, name: true, email: true } },
        items: true,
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

    const buffer = await this.pdf.render(invoice);
    return { buffer, filename: `invoice-${invoice.invoiceNumber}.pdf` };
  }

  // Lazily generates and persists a URL-safe random token used in public links.
  // Idempotent: returns the existing token if one is already stored.
  async ensurePublicToken(userId: string, id: string): Promise<string> {
    const existing = await this.prisma.invoice.findFirst({
      where: { id, userId },
      select: { publicToken: true },
    });
    if (!existing) throw new NotFoundException('Invoice not found');
    if (existing.publicToken) return existing.publicToken;

    const token = randomBytes(24).toString('base64url');
    await this.prisma.invoice.update({
      where: { id },
      data: { publicToken: token },
    });
    return token;
  }

  async sendInvoice(userId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, userId },
      include: {
        client: { select: { id: true, name: true, email: true } },
        items: true,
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

    if (!invoice.client.email) {
      throw new BadRequestException(
        'This client has no email on file. Add one in the client form before sending.',
      );
    }

    const token = await this.ensurePublicToken(userId, id);
    const buffer = await this.pdf.render(invoice);
    const baseUrl = (this.config.get<string>('PUBLIC_BASE_URL') ?? 'http://localhost:3000').replace(/\/$/, '');
    const publicUrl = `${baseUrl}/public/invoices/${token}`;

    const subject = `Invoice ${invoice.invoiceNumber} from ${invoice.user.name}`;
    const greeting = `Hi ${invoice.client.name.split(' ')[0]},`;
    const html = this.renderEmailHtml({
      greeting,
      senderName: invoice.user.name,
      invoiceNumber: invoice.invoiceNumber,
      currency: invoice.currency ?? invoice.user.currency,
      total: invoice.totalAmount.toString(),
      dueDate: invoice.dueDate ? invoice.dueDate.toISOString().slice(0, 10) : null,
      publicUrl,
      brandColor: invoice.user.brandColor,
    });

    await this.mail.send({
      to: invoice.client.email,
      subject,
      html,
      text: `${greeting}\n\nYour invoice ${invoice.invoiceNumber} is ready.\nView it online: ${publicUrl}\n\nThanks,\n${invoice.user.name}`,
      attachments: [
        {
          filename: `invoice-${invoice.invoiceNumber}.pdf`,
          content: buffer,
          contentType: 'application/pdf',
        },
      ],
    });

    // Persist the side-effects: status flip (only from draft), sent event, viewed event later.
    await this.prisma.$transaction(async (tx) => {
      const wasDraft = invoice.status === 'draft';
      if (wasDraft) {
        await tx.invoice.update({
          where: { id },
          data: { status: 'sent' },
        });
        await tx.invoiceEvent.create({
          data: {
            invoiceId: id,
            type: InvoiceEventType.status_changed,
            actor: 'user',
            payload: { from: 'draft', to: 'sent', reason: 'emailed' },
          },
        });
      }
      await tx.invoiceEvent.create({
        data: {
          invoiceId: id,
          type: InvoiceEventType.sent,
          actor: 'user',
          payload: { to: invoice.client.email, subject },
        },
      });
    });

    this.webhooks.dispatch(userId, 'invoice.sent', {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      to: invoice.client.email,
      publicUrl,
    });
    return { ok: true, to: invoice.client.email, publicUrl };
  }

  private renderEmailHtml(p: {
    greeting: string;
    senderName: string;
    invoiceNumber: string;
    currency: string;
    total: string;
    dueDate: string | null;
    publicUrl: string;
    brandColor: string | null;
  }): string {
    const accent = p.brandColor && /^#?[0-9A-Fa-f]{6}$/.test(p.brandColor)
      ? (p.brandColor.startsWith('#') ? p.brandColor : `#${p.brandColor}`)
      : '#1976d2';
    const due = p.dueDate ? `<p style="margin:6px 0;color:#555;">Due: <strong>${p.dueDate}</strong></p>` : '';
    return `<!doctype html>
<html><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f5f5f7;margin:0;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.05);">
    <div style="background:${accent};padding:20px 24px;color:#fff;">
      <div style="font-size:14px;opacity:0.9;letter-spacing:0.5px;">INVOICE</div>
      <div style="font-size:22px;font-weight:700;margin-top:4px;">#${p.invoiceNumber}</div>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 16px 0;">${p.greeting}</p>
      <p style="margin:0 0 16px 0;color:#333;">Your invoice from <strong>${p.senderName}</strong> is attached as a PDF and also viewable online.</p>
      <p style="margin:6px 0;color:#555;">Total: <strong>${p.currency} ${parseFloat(p.total).toFixed(2)}</strong></p>
      ${due}
      <div style="margin:24px 0;text-align:center;">
        <a href="${p.publicUrl}" style="display:inline-block;background:${accent};color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;">View invoice</a>
      </div>
      <p style="margin:24px 0 0 0;color:#999;font-size:12px;">If the button doesn't work, copy this URL: ${p.publicUrl}</p>
    </div>
  </div>
</body></html>`;
  }

  private async assertClientOwned(userId: string, clientId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, userId },
      select: { id: true },
    });
    if (!client) throw new NotFoundException('Client not found');
  }

  private computeItemTotals(items: InvoiceItemDto[]): ComputedItem[] {
    return items.map((item) => ({
      ...item,
      total: new Prisma.Decimal(item.quantity).mul(item.price),
    }));
  }

  private computeTotals(
    items: ComputedItem[],
    discountType: DiscountType,
    discountValue: number | Prisma.Decimal,
    taxRate: number | Prisma.Decimal,
  ): ComputedTotals {
    const subtotal = items.reduce(
      (acc, i) => acc.add(i.total),
      new Prisma.Decimal(0),
    );

    const discValue = new Prisma.Decimal(discountValue);
    let discountAmount = new Prisma.Decimal(0);
    if (discountType === DiscountType.percentage) {
      discountAmount = subtotal.mul(discValue).div(100);
    } else if (discountType === DiscountType.fixed) {
      discountAmount = Prisma.Decimal.min(discValue, subtotal);
    }

    const taxableBase = subtotal.sub(discountAmount);
    const taxAmount = taxableBase.mul(new Prisma.Decimal(taxRate)).div(100);

    return {
      subtotal: this.round2(subtotal),
      discountAmount: this.round2(discountAmount),
      taxAmount: this.round2(taxAmount),
      totalAmount: this.round2(taxableBase.add(taxAmount)),
    };
  }

  // DB column is Decimal(12,2); explicit rounding keeps math deterministic.
  private round2(v: Prisma.Decimal): Prisma.Decimal {
    return v.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  }

  private handleUniqueConflict(e: unknown) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      throw new ConflictException(
        'Invoice number already exists for this user',
      );
    }
  }
}
