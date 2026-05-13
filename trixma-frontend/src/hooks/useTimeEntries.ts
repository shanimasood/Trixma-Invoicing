import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  billTimeEntries,
  createTimeEntry,
  deleteTimeEntry,
  listTimeEntries,
  updateTimeEntry,
  type CreateTimeEntryInput,
  type ListTimeEntryFilters,
  type UpdateTimeEntryInput,
} from '../api/time-entries.api';

const KEY = ['time-entries'] as const;

export function useTimeEntriesList(filters: ListTimeEntryFilters = {}) {
  return useQuery({
    queryKey: [...KEY, filters],
    queryFn: () => listTimeEntries(filters),
  });
}

function invalidate(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: KEY });
}

export function useCreateTimeEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTimeEntryInput) => createTimeEntry(input),
    onSuccess: () => invalidate(qc),
  });
}

export function useUpdateTimeEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateTimeEntryInput }) =>
      updateTimeEntry(id, input),
    onSuccess: () => invalidate(qc),
  });
}

export function useDeleteTimeEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTimeEntry(id),
    onSuccess: () => invalidate(qc),
  });
}

export function useBillTimeEntries() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entryIds: string[]) => billTimeEntries(entryIds),
    onSuccess: () => {
      invalidate(qc);
      // The new invoice + dashboard need refreshing too.
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
