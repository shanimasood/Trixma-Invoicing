import { api } from './client';

export type InvoiceStatus =
  | 'draft'
  | 'sent'
  | 'viewed'
  | 'paid'
  | 'overdue'
  | 'cancelled';
export type DiscountType = 'none' | 'percentage' | 'fixed';
export type DocumentType = 'invoice' | 'estimate' | 'credit_note';

export type InvoiceEventType =
  | 'created'
  | 'status_changed'
  | 'edited'
  | 'sent'
  | 'viewed'
  | 'reminder_sent'
  | 'payment_recorded'
  | 'payment_deleted';

export interface InvoiceEvent {
  id: string;
  invoiceId: string;
  type: InvoiceEventType;
  payload: Record<string, unknown>;
  actor: 'user' | 'system';
  createdAt: string;
}

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  itemName: string;
  quantity: string;
  price: string;
  total: string;
  position: number;
}

export interface InvoiceListItem {
  id: string;
  userId: string;
  clientId: string;
  documentType: DocumentType;
  invoiceNumber: string;
  status: InvoiceStatus;
  subtotal: string;
  discountType: DiscountType;
  discountValue: string;
  discountAmount: string;
  taxRate: string;
  taxAmount: string;
  totalAmount: string;
  amountPaid: string;
  // Per-invoice currency override; null means "use the user's default".
  currency: string | null;
  dueDate: string | null;
  terms: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  client: { id: string; name: string };
}

export interface InvoiceDetail extends Omit<InvoiceListItem, 'client'> {
  client: { id: string; name: string; email: string | null };
  items: InvoiceItem[];
}

export interface InvoiceItemInput {
  itemName: string;
  quantity: number;
  price: number;
  position?: number;
}

export interface CreateInvoiceInput {
  clientId: string;
  documentType?: DocumentType;
  // Optional — backend auto-generates if omitted.
  invoiceNumber?: string;
  status?: InvoiceStatus;
  dueDate?: string;
  discountType?: DiscountType;
  discountValue?: number;
  taxRate?: number;
  terms?: string;
  notes?: string;
  currency?: string;
  items: InvoiceItemInput[];
}

export type UpdateInvoiceInput = Partial<CreateInvoiceInput>;

export interface InvoiceListFilters {
  status?: InvoiceStatus;
  clientId?: string;
  documentType?: DocumentType;
  search?: string;
  fromDate?: string;
  toDate?: string;
  minAmount?: number;
  maxAmount?: number;
}

export async function listInvoices(filters: InvoiceListFilters = {}): Promise<InvoiceListItem[]> {
  const { data } = await api.get<InvoiceListItem[]>('/invoices', { params: filters });
  return data;
}

export async function getInvoice(id: string): Promise<InvoiceDetail> {
  const { data } = await api.get<InvoiceDetail>(`/invoices/${id}`);
  return data;
}

export async function createInvoice(input: CreateInvoiceInput): Promise<InvoiceDetail> {
  const { data } = await api.post<InvoiceDetail>('/invoices', input);
  return data;
}

export async function updateInvoice(id: string, input: UpdateInvoiceInput): Promise<InvoiceDetail> {
  const { data } = await api.patch<InvoiceDetail>(`/invoices/${id}`, input);
  return data;
}

export async function deleteInvoice(id: string): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/invoices/${id}`);
  return data;
}

export async function duplicateInvoice(id: string): Promise<InvoiceDetail> {
  const { data } = await api.post<InvoiceDetail>(`/invoices/${id}/duplicate`);
  return data;
}

export async function getNextInvoiceNumber(
  clientId: string,
  documentType: DocumentType = 'invoice',
): Promise<string> {
  const { data } = await api.get<{ invoiceNumber: string }>('/invoices/next-number', {
    params: { clientId, documentType },
  });
  return data.invoiceNumber;
}

export async function convertEstimateToInvoice(id: string): Promise<InvoiceDetail> {
  const { data } = await api.post<InvoiceDetail>(`/invoices/${id}/convert`);
  return data;
}

export async function listInvoiceEvents(invoiceId: string): Promise<InvoiceEvent[]> {
  const { data } = await api.get<InvoiceEvent[]>(`/invoices/${invoiceId}/events`);
  return data;
}

export interface SendInvoiceResult {
  ok: true;
  to: string;
  publicUrl: string;
}

export async function sendInvoiceEmail(invoiceId: string): Promise<SendInvoiceResult> {
  const { data } = await api.post<SendInvoiceResult>(`/invoices/${invoiceId}/send`);
  return data;
}

export async function getInvoiceShareToken(invoiceId: string): Promise<string> {
  const { data } = await api.post<{ token: string }>(`/invoices/${invoiceId}/share`);
  return data.token;
}
