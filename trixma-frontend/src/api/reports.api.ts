import { api } from './client';

export interface RevenueByMonthRow {
  month: string;
  revenue: number;
  invoiceCount: number;
}

export interface RevenueByClientRow {
  clientId: string;
  clientName: string;
  revenue: number;
  invoiceCount: number;
}

export type AgedBucket = 'current' | '1-30' | '31-60' | '61-90' | '90+';

export interface AgedReceivablesRow {
  bucket: AgedBucket;
  total: number;
  invoiceCount: number;
}

export interface TaxByMonthRow {
  month: string;
  taxableBase: number;
  tax: number;
}

export interface DateRange {
  from?: string;
  to?: string;
}

export async function getRevenueByMonth(range: DateRange = {}): Promise<RevenueByMonthRow[]> {
  const { data } = await api.get<RevenueByMonthRow[]>('/reports/revenue-by-month', { params: range });
  return data;
}

export async function getRevenueByClient(range: DateRange = {}): Promise<RevenueByClientRow[]> {
  const { data } = await api.get<RevenueByClientRow[]>('/reports/revenue-by-client', { params: range });
  return data;
}

export async function getAgedReceivables(): Promise<AgedReceivablesRow[]> {
  const { data } = await api.get<AgedReceivablesRow[]>('/reports/aged-receivables');
  return data;
}

export async function getTaxByMonth(range: DateRange = {}): Promise<TaxByMonthRow[]> {
  const { data } = await api.get<TaxByMonthRow[]>('/reports/tax-by-month', { params: range });
  return data;
}
