import { useQuery } from '@tanstack/react-query';
import {
  getAgedReceivables,
  getRevenueByClient,
  getRevenueByMonth,
  getTaxByMonth,
  type DateRange,
} from '../api/reports.api';

export function useRevenueByMonth(range: DateRange = {}) {
  return useQuery({
    queryKey: ['reports', 'revenue-by-month', range],
    queryFn: () => getRevenueByMonth(range),
  });
}

export function useRevenueByClient(range: DateRange = {}) {
  return useQuery({
    queryKey: ['reports', 'revenue-by-client', range],
    queryFn: () => getRevenueByClient(range),
  });
}

export function useAgedReceivables() {
  return useQuery({
    queryKey: ['reports', 'aged-receivables'],
    queryFn: getAgedReceivables,
  });
}

export function useTaxByMonth(range: DateRange = {}) {
  return useQuery({
    queryKey: ['reports', 'tax-by-month', range],
    queryFn: () => getTaxByMonth(range),
  });
}
