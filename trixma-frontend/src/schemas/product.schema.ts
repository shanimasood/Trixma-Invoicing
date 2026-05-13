import { z } from 'zod';

const decimalString = z
  .string()
  .min(1, 'Required')
  .regex(/^\d+(\.\d{1,2})?$/, 'Number with up to 2 decimals');

const optionalDecimal = z
  .string()
  .refine((v) => v === '' || /^-?\d+(\.\d{1,2})?$/.test(v), {
    message: 'Number with up to 2 decimals',
  });

export const productFormSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(200, 'Too long'),
  description: z.string().max(2000, 'Too long'),
  price: decimalString,
  unit: z.string().max(40, 'Too long'),
  active: z.boolean(),
  trackStock: z.boolean(),
  stockOnHand: optionalDecimal,
  lowStockThreshold: optionalDecimal,
});

export type ProductFormInput = z.infer<typeof productFormSchema>;

export function toProductApiInput(form: ProductFormInput) {
  const blank = (s: string) => s.trim() === '';
  const numOrUndef = (s: string) => (blank(s) ? undefined : parseFloat(s));
  return {
    name: form.name.trim(),
    description: blank(form.description) ? undefined : form.description.trim(),
    price: parseFloat(form.price),
    unit: blank(form.unit) ? undefined : form.unit.trim(),
    active: form.active,
    trackStock: form.trackStock,
    stockOnHand: form.trackStock ? numOrUndef(form.stockOnHand) : undefined,
    lowStockThreshold: form.trackStock ? numOrUndef(form.lowStockThreshold) : undefined,
  };
}

export const defaultProductForm = (): ProductFormInput => ({
  name: '',
  description: '',
  price: '0',
  unit: '',
  active: true,
  trackStock: false,
  stockOnHand: '',
  lowStockThreshold: '',
});
