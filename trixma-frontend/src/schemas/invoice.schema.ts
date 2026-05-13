import { z } from 'zod';
import type { CreateInvoiceInput, DiscountType, DocumentType } from '../api/invoices.api';

const decimalString = z
  .string()
  .min(1, 'Required')
  .regex(/^\d+(\.\d{1,2})?$/, 'Number with up to 2 decimals');

const optionalDecimalString = z
  .string()
  .refine((v) => v === '' || /^\d+(\.\d{1,2})?$/.test(v), {
    message: 'Number with up to 2 decimals',
  });

const isoDateString = z
  .string()
  .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), {
    message: 'Use YYYY-MM-DD',
  });

export const invoiceItemFormSchema = z.object({
  itemName: z.string().trim().min(1, 'Required').max(200, 'Too long'),
  quantity: decimalString,
  price: decimalString,
});

export const invoiceFormSchema = z.object({
  clientId: z.string().uuid('Pick a client'),
  documentType: z.enum(['invoice', 'estimate', 'credit_note']),
  // invoiceNumber is optional in create — backend will auto-generate. Empty string
  // is fine. The form prefills with a preview from the backend after a client is picked.
  invoiceNumber: z.string().trim().max(40, 'Too long'),
  status: z.enum(['draft', 'sent', 'viewed', 'paid', 'overdue', 'cancelled']),
  dueDate: isoDateString,
  discountType: z.enum(['none', 'percentage', 'fixed']),
  discountValue: optionalDecimalString,
  taxRate: optionalDecimalString,
  terms: z.string().max(5000, 'Too long'),
  notes: z.string().max(5000, 'Too long'),
  // Empty = inherit user's default. Otherwise must be 3 uppercase ISO letters.
  currency: z
    .string()
    .max(3)
    .refine((v) => v === '' || /^[A-Z]{3}$/.test(v), {
      message: 'Use 3 uppercase letters (e.g. EUR)',
    }),
  items: z.array(invoiceItemFormSchema).min(1, 'At least one item is required'),
});

export type InvoiceFormInput = z.infer<typeof invoiceFormSchema>;
export type InvoiceItemFormInput = z.infer<typeof invoiceItemFormSchema>;

const parseOrZero = (v: string) => {
  if (v.trim() === '') return 0;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

export function toInvoiceApiInput(form: InvoiceFormInput): CreateInvoiceInput {
  const trimmedNumber = form.invoiceNumber.trim();
  return {
    clientId: form.clientId,
    documentType: form.documentType,
    // Empty -> omit so backend auto-generates.
    invoiceNumber: trimmedNumber === '' ? undefined : trimmedNumber,
    status: form.status,
    dueDate: form.dueDate.trim() === '' ? undefined : form.dueDate.trim(),
    discountType: form.discountType,
    discountValue: form.discountType === 'none' ? 0 : parseOrZero(form.discountValue),
    taxRate: parseOrZero(form.taxRate),
    terms: form.terms.trim() === '' ? undefined : form.terms.trim(),
    notes: form.notes.trim() === '' ? undefined : form.notes.trim(),
    currency: form.currency.trim() === '' ? undefined : form.currency.trim().toUpperCase(),
    items: form.items.map((item, idx) => ({
      itemName: item.itemName.trim(),
      quantity: parseFloat(item.quantity),
      price: parseFloat(item.price),
      position: idx,
    })),
  };
}

export const emptyItem = (): InvoiceItemFormInput => ({
  itemName: '',
  quantity: '1',
  price: '0',
});

export const defaultInvoiceForm = (
  documentType: DocumentType = 'invoice',
): InvoiceFormInput => ({
  clientId: '',
  documentType,
  invoiceNumber: '',
  status: 'draft',
  dueDate: '',
  discountType: 'none',
  discountValue: '',
  taxRate: '',
  terms: '',
  notes: '',
  currency: '',
  items: [emptyItem()],
});
