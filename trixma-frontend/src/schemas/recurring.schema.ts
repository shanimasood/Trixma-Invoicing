import { z } from 'zod';
import type { CreateRecurringInput } from '../api/recurring.api';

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

const requiredIsoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const recurringItemFormSchema = z.object({
  itemName: z.string().trim().min(1, 'Required').max(200, 'Too long'),
  quantity: decimalString,
  price: decimalString,
});

export const recurringFormSchema = z.object({
  clientId: z.string().uuid('Pick a client'),
  cadence: z.enum(['weekly', 'monthly', 'quarterly', 'yearly']),
  startDate: requiredIsoDateString,
  endDate: isoDateString,
  active: z.boolean(),
  discountType: z.enum(['none', 'percentage', 'fixed']),
  discountValue: optionalDecimalString,
  taxRate: optionalDecimalString,
  terms: z.string().max(5000, 'Too long'),
  notes: z.string().max(5000, 'Too long'),
  items: z.array(recurringItemFormSchema).min(1, 'At least one item is required'),
});

export type RecurringFormInput = z.infer<typeof recurringFormSchema>;

const parseOrZero = (v: string) => {
  if (v.trim() === '') return 0;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

export function toRecurringApiInput(form: RecurringFormInput): CreateRecurringInput {
  return {
    clientId: form.clientId,
    cadence: form.cadence,
    startDate: form.startDate,
    endDate: form.endDate.trim() === '' ? undefined : form.endDate.trim(),
    active: form.active,
    discountType: form.discountType,
    discountValue: form.discountType === 'none' ? 0 : parseOrZero(form.discountValue),
    taxRate: parseOrZero(form.taxRate),
    terms: form.terms.trim() === '' ? undefined : form.terms.trim(),
    notes: form.notes.trim() === '' ? undefined : form.notes.trim(),
    items: form.items.map((it) => ({
      itemName: it.itemName.trim(),
      quantity: parseFloat(it.quantity),
      price: parseFloat(it.price),
    })),
  };
}

export const emptyRecurringItem = () => ({ itemName: '', quantity: '1', price: '0' });

export const defaultRecurringForm = (): RecurringFormInput => {
  const today = new Date().toISOString().slice(0, 10);
  return {
    clientId: '',
    cadence: 'monthly',
    startDate: today,
    endDate: '',
    active: true,
    discountType: 'none',
    discountValue: '',
    taxRate: '',
    terms: '',
    notes: '',
    items: [emptyRecurringItem()],
  };
};
