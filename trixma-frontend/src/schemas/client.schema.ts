import { z } from 'zod';

const optionalEmail = z
  .string()
  .max(160, 'Email too long')
  .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
    message: 'Enter a valid email',
  });

export const clientFormSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(160, 'Name too long'),
  // Optional client code used in auto-generated invoice numbers.
  // Empty string is fine — backend will derive one from the name.
  code: z
    .string()
    .max(20, 'Max 20 characters')
    .refine((v) => v === '' || /^[A-Za-z0-9-]+$/.test(v), {
      message: 'Letters, numbers, and dashes only',
    }),
  email: optionalEmail,
  phone: z.string().max(40, 'Phone too long'),
  address: z.string().max(2000, 'Address too long'),
  // Either '' (no avatar) or a local file URI (file://...) or a remote URL (http://... or /uploads/...).
  avatarUrl: z.string().max(500),
});

export type ClientFormInput = z.infer<typeof clientFormSchema>;

// Convert form values to the API payload, dropping empty optional strings.
// NOTE: avatarUrl that's still a `file://` URI must be uploaded BEFORE calling this.
export function toClientApiInput(form: ClientFormInput) {
  const blank = (s: string) => s.trim() === '';
  return {
    name: form.name.trim(),
    code: blank(form.code) ? undefined : form.code.trim().toUpperCase(),
    email: blank(form.email) ? undefined : form.email.trim(),
    phone: blank(form.phone) ? undefined : form.phone.trim(),
    address: blank(form.address) ? undefined : form.address.trim(),
    avatarUrl: blank(form.avatarUrl) ? undefined : form.avatarUrl.trim(),
  };
}

export function isLocalFileUri(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith('file://');
}
