import { api } from './client';
import type { InvoiceDetail } from './invoices.api';

export interface Expense {
  id: string;
  userId: string;
  clientId: string | null;
  vendor: string;
  category: string | null;
  amount: string;
  currency: string | null;
  date: string;
  billable: boolean;
  billed: boolean;
  billedInvoiceId: string | null;
  receiptUrl: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  client: { id: string; name: string } | null;
}

export interface CreateExpenseInput {
  clientId?: string;
  vendor: string;
  category?: string;
  amount: number;
  currency?: string;
  date: string;
  billable?: boolean;
  receiptUrl?: string;
  notes?: string;
}

export type UpdateExpenseInput = Partial<CreateExpenseInput>;

export interface ListExpenseFilters {
  billed?: boolean;
  billable?: boolean;
  clientId?: string;
}

export async function listExpenses(filters: ListExpenseFilters = {}): Promise<Expense[]> {
  const params: Record<string, string> = {};
  if (filters.billed !== undefined) params.billed = String(filters.billed);
  if (filters.billable !== undefined) params.billable = String(filters.billable);
  if (filters.clientId) params.clientId = filters.clientId;
  const { data } = await api.get<Expense[]>('/expenses', { params });
  return data;
}

export async function createExpense(input: CreateExpenseInput): Promise<Expense> {
  const { data } = await api.post<Expense>('/expenses', input);
  return data;
}

export async function updateExpense(id: string, input: UpdateExpenseInput): Promise<Expense> {
  const { data } = await api.patch<Expense>(`/expenses/${id}`, input);
  return data;
}

export async function deleteExpense(id: string): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/expenses/${id}`);
  return data;
}

export async function billExpenses(expenseIds: string[]): Promise<InvoiceDetail> {
  const { data } = await api.post<InvoiceDetail>('/expenses/bill', { expenseIds });
  return data;
}
