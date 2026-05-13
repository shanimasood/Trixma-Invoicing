import { api } from './client';
import type { AuthUser } from '../store/auth.store';

export interface UpdateMeInput {
  name?: string;
  currency?: string;
  invoicePrefix?: string;
  logoUrl?: string;
  brandColor?: string;
}

export async function updateMe(input: UpdateMeInput): Promise<AuthUser> {
  const { data } = await api.patch<AuthUser>('/me', input);
  return data;
}
