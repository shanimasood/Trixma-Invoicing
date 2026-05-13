import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  convertEstimateToInvoice,
  createInvoice,
  deleteInvoice,
  duplicateInvoice,
  getInvoice,
  getInvoiceShareToken,
  listInvoiceEvents,
  listInvoices,
  sendInvoiceEmail,
  updateInvoice,
  type CreateInvoiceInput,
  type InvoiceListFilters,
  type UpdateInvoiceInput,
} from '../api/invoices.api';

const KEYS = {
  list: (filters?: InvoiceListFilters) => ['invoices', 'list', filters ?? {}] as const,
  detail: (id: string) => ['invoices', 'detail', id] as const,
  all: ['invoices'] as const,
};

export function useInvoicesList(filters: InvoiceListFilters = {}) {
  return useQuery({
    queryKey: KEYS.list(filters),
    queryFn: () => listInvoices(filters),
  });
}

export function useInvoice(id: string | undefined) {
  return useQuery({
    queryKey: id ? KEYS.detail(id) : ['invoices', 'detail', 'noop'],
    queryFn: () => getInvoice(id as string),
    enabled: !!id,
  });
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: KEYS.all });
  qc.invalidateQueries({ queryKey: ['dashboard'] });
}

export function useCreateInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInvoiceInput) => createInvoice(input),
    onSuccess: () => invalidateAll(qc),
  });
}

export function useUpdateInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateInvoiceInput }) =>
      updateInvoice(id, input),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
      qc.invalidateQueries({ queryKey: ['invoices', 'events', id] });
      invalidateAll(qc);
    },
  });
}

export function useDeleteInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteInvoice(id),
    onSuccess: () => invalidateAll(qc),
  });
}

export function useDuplicateInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => duplicateInvoice(id),
    onSuccess: () => invalidateAll(qc),
  });
}

export function useConvertEstimate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => convertEstimateToInvoice(id),
    onSuccess: () => invalidateAll(qc),
  });
}

export function useSendInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => sendInvoiceEmail(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
      qc.invalidateQueries({ queryKey: ['invoices', 'events', id] });
      invalidateAll(qc);
    },
  });
}

export function useShareInvoice() {
  return useMutation({
    mutationFn: (id: string) => getInvoiceShareToken(id),
  });
}

export function useInvoiceEvents(id: string | undefined) {
  return useQuery({
    queryKey: id ? ['invoices', 'events', id] : ['invoices', 'events', 'noop'],
    queryFn: () => listInvoiceEvents(id as string),
    enabled: !!id,
  });
}
