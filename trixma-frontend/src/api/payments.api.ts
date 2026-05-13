import { api } from './client';

export interface Payment {
  id: string;
  invoiceId: string;
  amount: string;
  paidAt: string;
  method: string | null;
  notes: string | null;
  createdAt: string;
}

export interface RecordPaymentInput {
  amount: number;
  paidAt: string;
  method?: string;
  notes?: string;
}

export async function listPayments(invoiceId: string): Promise<Payment[]> {
  const { data } = await api.get<Payment[]>(`/invoices/${invoiceId}/payments`);
  return data;
}

export async function recordPayment(invoiceId: string, input: RecordPaymentInput): Promise<Payment> {
  const { data } = await api.post<Payment>(`/invoices/${invoiceId}/payments`, input);
  return data;
}

export async function deletePayment(invoiceId: string, paymentId: string): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/invoices/${invoiceId}/payments/${paymentId}`);
  return data;
}
