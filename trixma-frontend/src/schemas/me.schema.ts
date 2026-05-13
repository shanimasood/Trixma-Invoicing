import { z } from 'zod';

export const profileFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(120, 'Name must be at most 120 characters'),
  currency: z
    .string()
    .trim()
    .length(3, 'Use a 3-letter ISO code')
    .regex(/^[A-Z]{3}$/, 'Use uppercase letters only (e.g. USD)'),
  invoicePrefix: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(10, 'Max 10 characters')
    .regex(/^[A-Za-z0-9-]+$/, 'Letters, numbers, and dashes only'),
  // Either '' (no brand color), or a 6-digit hex with optional leading '#'.
  brandColor: z
    .string()
    .max(7)
    .refine((v) => v === '' || /^#?[0-9A-Fa-f]{6}$/.test(v), {
      message: 'Use a 6-digit hex like #1976d2',
    }),
  // Either '' (no logo) or a local file:// URI (newly picked) or a remote /uploads/... path.
  logoUrl: z.string().max(500),
});

export type ProfileFormInput = z.infer<typeof profileFormSchema>;

export function toProfileApiInput(form: ProfileFormInput) {
  const blank = (s: string) => s.trim() === '';
  const trimmedColor = form.brandColor.trim();
  return {
    name: form.name.trim(),
    currency: form.currency.trim().toUpperCase(),
    invoicePrefix: form.invoicePrefix.trim().toUpperCase(),
    brandColor: blank(trimmedColor)
      ? undefined
      : trimmedColor.startsWith('#')
      ? trimmedColor
      : `#${trimmedColor}`,
    logoUrl: blank(form.logoUrl) ? undefined : form.logoUrl.trim(),
  };
}

export function isLocalFileUri(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith('file://');
}
