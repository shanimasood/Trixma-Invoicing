import { api } from './client';
import type { DiscountType } from './invoices.api';

export type RecurringCadence = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface RecurringItem {
  itemName: string;
  quantity: number;
  price: number;
}

export interface RecurringInvoice {
  id: string;
  userId: string;
  clientId: string;
  cadence: RecurringCadence;
  startDate: string;
  endDate: string | null;
  nextRunAt: string;
  active: boolean;
  taxRate: string;
  discountType: DiscountType;
  discountValue: string;
  terms: string | null;
  notes: string | null;
  items: RecurringItem[];
  lastRunAt: string | null;
  lastInvoiceId: string | null;
  createdAt: string;
  updatedAt: string;
  client: { id: string; name: string };
}

export interface CreateRecurringInput {
  clientId: string;
  cadence: RecurringCadence;
  startDate: string;
  endDate?: string;
  active?: boolean;
  taxRate?: number;
  discountType?: DiscountType;
  discountValue?: number;
  terms?: string;
  notes?: string;
  items: RecurringItem[];
}

export type UpdateRecurringInput = Partial<CreateRecurringInput>;

export async function listRecurring(): Promise<RecurringInvoice[]> {
  const { data } = await api.get<RecurringInvoice[]>('/recurring');
  return data;
}

export async function getRecurring(id: string): Promise<RecurringInvoice> {
  const { data } = await api.get<RecurringInvoice>(`/recurring/${id}`);
  return data;
}

export async function createRecurring(input: CreateRecurringInput): Promise<RecurringInvoice> {
  const { data } = await api.post<RecurringInvoice>('/recurring', input);
  return data;
}

export async function updateRecurring(id: string, input: UpdateRecurringInput): Promise<RecurringInvoice> {
  const { data } = await api.patch<RecurringInvoice>(`/recurring/${id}`, input);
  return data;
}

export async function deleteRecurring(id: string): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/recurring/${id}`);
  return data;
}
