import { Injectable, Logger } from '@nestjs/common';
import PDFDocument = require('pdfkit');
import { DiscountType, Prisma } from '@prisma/client';
import { existsSync } from 'fs';
import { join } from 'path';

type InvoiceForPdf = Prisma.InvoiceGetPayload<{
  include: {
    client: { select: { id: true; name: true; email: true } };
    items: true;
    user: {
      select: {
        name: true;
        email: true;
        currency: true;
        logoUrl: true;
        brandColor: true;
      };
    };
  };
}>;

@Injectable()
export class InvoicePdfService {
  private readonly logger = new Logger(InvoicePdfService.name);

  render(invoice: InvoiceForPdf): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      this.drawHeader(doc, invoice);
      this.drawParties(doc, invoice);
      this.drawItemsTable(doc, invoice);
      this.drawTotals(doc, invoice);
      this.drawTermsAndNotes(doc, invoice);

      doc.end();
    });
  }

  private drawHeader(doc: PDFKit.PDFDocument, invoice: InvoiceForPdf) {
    const accent = this.brandAccent(invoice.user.brandColor);

    // Logo (if present) goes top-right; falls back gracefully if the file is missing.
    const logoPath = this.resolveLogoPath(invoice.user.logoUrl);
    if (logoPath) {
      try {
        doc.image(logoPath, 430, 40, { fit: [120, 50], align: 'right' });
      } catch (e) {
        this.logger.warn(`Could not embed logo at ${logoPath}: ${(e as Error).message}`);
      }
    }

    doc
      .fontSize(22)
      .fillColor(accent)
      .font('Helvetica-Bold')
      .text('INVOICE', 50, 50, { align: 'left' });
    doc.fillColor('#000');

    const startY = 90;
    doc.fontSize(10).font('Helvetica');
    doc.text(`Invoice #: ${invoice.invoiceNumber}`, 50, startY);
    doc.text(`Date: ${this.formatDate(invoice.createdAt)}`, 50, startY + 14);
    if (invoice.dueDate) {
      doc.text(`Due: ${this.formatDate(invoice.dueDate)}`, 50, startY + 28);
    }
    doc.text(`Status: ${invoice.status.toUpperCase()}`, 50, startY + 42);
  }

  private brandAccent(hex: string | null): string {
    if (hex && /^#?[0-9A-Fa-f]{6}$/.test(hex)) {
      return hex.startsWith('#') ? hex : `#${hex}`;
    }
    return '#000000';
  }

  // Logo URLs come back as "/uploads/images/<file>". Resolve to an on-disk path
  // that pdfkit can read. Returns null if the file isn't present.
  private resolveLogoPath(logoUrl: string | null): string | null {
    if (!logoUrl) return null;
    const stripped = logoUrl.replace(/^\/+/, '');
    const fullPath = join(process.cwd(), stripped);
    return existsSync(fullPath) ? fullPath : null;
  }

  private drawParties(doc: PDFKit.PDFDocument, invoice: InvoiceForPdf) {
    const top = 160;

    doc.fontSize(10).font('Helvetica-Bold').text('FROM', 50, top);
    doc
      .font('Helvetica')
      .text(invoice.user.name, 50, top + 15)
      .text(invoice.user.email, 50, top + 30);

    doc.font('Helvetica-Bold').text('BILL TO', 300, top);
    doc.font('Helvetica').text(invoice.client.name, 300, top + 15);
    if (invoice.client.email) {
      doc.text(invoice.client.email, 300, top + 30);
    }
  }

  private drawItemsTable(doc: PDFKit.PDFDocument, invoice: InvoiceForPdf) {
    const tableTop = 250;
    const cols = {
      item: 50,
      qty: 320,
      price: 390,
      total: 480,
    };
    const currency = invoice.currency ?? invoice.user.currency;

    doc.font('Helvetica-Bold').fontSize(10);
    doc.text('Item', cols.item, tableTop);
    doc.text('Qty', cols.qty, tableTop, { width: 60, align: 'right' });
    doc.text(`Price (${currency})`, cols.price, tableTop, {
      width: 80,
      align: 'right',
    });
    doc.text(`Total (${currency})`, cols.total, tableTop, {
      width: 65,
      align: 'right',
    });

    doc
      .moveTo(50, tableTop + 15)
      .lineTo(545, tableTop + 15)
      .stroke();

    doc.font('Helvetica');
    let y = tableTop + 25;
    const sorted = [...invoice.items].sort((a, b) => a.position - b.position);

    for (const item of sorted) {
      if (y > 720) {
        doc.addPage();
        y = 50;
      }
      doc.text(item.itemName, cols.item, y, { width: 260 });
      doc.text(this.formatNumber(item.quantity), cols.qty, y, {
        width: 60,
        align: 'right',
      });
      doc.text(this.formatNumber(item.price), cols.price, y, {
        width: 80,
        align: 'right',
      });
      doc.text(this.formatNumber(item.total), cols.total, y, {
        width: 65,
        align: 'right',
      });
      y += 20;
    }

    doc.moveTo(50, y).lineTo(545, y).stroke();
    (doc as any)._tableEndY = y;
  }

  private drawTotals(doc: PDFKit.PDFDocument, invoice: InvoiceForPdf) {
    const currency = invoice.currency ?? invoice.user.currency;
    let y = (doc as any)._tableEndY + 15;

    const labelX = 320;
    const labelWidth = 150;
    const valueX = 480;
    const valueWidth = 65;

    const drawRow = (label: string, value: string, bold = false) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 12 : 10);
      doc.text(label, labelX, y, { width: labelWidth, align: 'right' });
      doc.text(value, valueX, y, { width: valueWidth, align: 'right' });
      y += bold ? 20 : 16;
    };

    drawRow(`Subtotal (${currency})`, this.formatNumber(invoice.subtotal));

    if (invoice.discountType !== DiscountType.none) {
      const label =
        invoice.discountType === DiscountType.percentage
          ? `Discount (${this.formatNumber(invoice.discountValue)}%)`
          : 'Discount';
      drawRow(`${label}`, `- ${this.formatNumber(invoice.discountAmount)}`);
    }

    if (Number(invoice.taxRate) > 0) {
      drawRow(
        `Tax (${this.formatNumber(invoice.taxRate)}%)`,
        this.formatNumber(invoice.taxAmount),
      );
    }

    // Separator before grand total.
    doc.moveTo(labelX, y).lineTo(545, y).stroke();
    y += 8;

    const accent = this.brandAccent(invoice.user.brandColor);
    doc.fillColor(accent);
    drawRow(
      `TOTAL (${currency})`,
      this.formatNumber(invoice.totalAmount),
      true,
    );
    doc.fillColor('#000');

    (doc as any)._afterTotalY = y + 10;
  }

  private drawTermsAndNotes(doc: PDFKit.PDFDocument, invoice: InvoiceForPdf) {
    let y = (doc as any)._afterTotalY;
    if (invoice.terms) {
      doc.font('Helvetica-Bold').fontSize(10).text('Terms', 50, y);
      doc.font('Helvetica').text(invoice.terms, 50, y + 15, { width: 495 });
      y += 15 + this.heightOf(doc, invoice.terms, 495) + 10;
    }
    if (invoice.notes) {
      doc.font('Helvetica-Bold').fontSize(10).text('Notes', 50, y);
      doc.font('Helvetica').text(invoice.notes, 50, y + 15, { width: 495 });
    }
  }

  private heightOf(doc: PDFKit.PDFDocument, text: string, width: number) {
    return doc.heightOfString(text, { width });
  }

  private formatDate(d: Date): string {
    return new Date(d).toISOString().slice(0, 10);
  }

  private formatNumber(value: Prisma.Decimal | number | string): string {
    const n = typeof value === 'object' ? value.toNumber() : Number(value);
    return n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
}
