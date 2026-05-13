import { api } from './client';
import type { InvoiceDetail } from './invoices.api';

export interface TimeEntry {
  id: string;
  userId: string;
  clientId: string | null;
  description: string;
  hours: string;
  hourlyRate: string;
  date: string;
  billed: boolean;
  billedInvoiceId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  client: { id: string; name: string } | null;
}

export interface CreateTimeEntryInput {
  clientId?: string;
  description: string;
  hours: number;
  hourlyRate?: number;
  date: string;
  notes?: string;
}

export type UpdateTimeEntryInput = Partial<CreateTimeEntryInput>;

export interface ListTimeEntryFilters {
  billed?: boolean;
  clientId?: string;
}

export async function listTimeEntries(filters: ListTimeEntryFilters = {}): Promise<TimeEntry[]> {
  const params: Record<string, string> = {};
  if (filters.billed !== undefined) params.billed = String(filters.billed);
  if (filters.clientId) params.clientId = filters.clientId;
  const { data } = await api.get<TimeEntry[]>('/time-entries', { params });
  return data;
}

export async function createTimeEntry(input: CreateTimeEntryInput): Promise<TimeEntry> {
  const { data } = await api.post<TimeEntry>('/time-entries', input);
  return data;
}

export async function updateTimeEntry(id: string, input: UpdateTimeEntryInput): Promise<TimeEntry> {
  const { data } = await api.patch<TimeEntry>(`/time-entries/${id}`, input);
  return data;
}

export async function deleteTimeEntry(id: string): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/time-entries/${id}`);
  return data;
}

export async function billTimeEntries(entryIds: string[]): Promise<InvoiceDetail> {
  const { data } = await api.post<InvoiceDetail>('/time-entries/bill', { entryIds });
  return data;
}
