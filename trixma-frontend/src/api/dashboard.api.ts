import { api } from './client';
import type { InvoiceStatus } from './invoices.api';

export type { InvoiceStatus };

// Decimal columns serialize to strings over JSON to preserve precision —
// always parseFloat at the edge before passing to a formatter.
export interface RecentInvoice {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  totalAmount: string;
  // Per-invoice currency override (null = use user's default).
  currency: string | null;
  dueDate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  userId: string;
  clientId: string;
  client: { id: string; name: string };
}

export interface DashboardOverview {
  totalInvoiced: string;
  totalPaid: string;
  totalOutstanding: string;
  overdueCount: number;
  invoiceCount: number;
  clientCount: number;
  recentInvoices: RecentInvoice[];
}

export async function getDashboardOverview(): Promise<DashboardOverview> {
  const { data } = await api.get<DashboardOverview>('/dashboard');
  return data;
}
