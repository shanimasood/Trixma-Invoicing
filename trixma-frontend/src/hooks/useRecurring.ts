import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRecurring,
  deleteRecurring,
  getRecurring,
  listRecurring,
  updateRecurring,
  type CreateRecurringInput,
  type UpdateRecurringInput,
} from '../api/recurring.api';

const KEYS = {
  list: ['recurring'] as const,
  detail: (id: string) => ['recurring', id] as const,
};

export function useRecurringList() {
  return useQuery({ queryKey: KEYS.list, queryFn: listRecurring });
}

export function useRecurring(id: string | undefined) {
  return useQuery({
    queryKey: id ? KEYS.detail(id) : ['recurring', 'noop'],
    queryFn: () => getRecurring(id as string),
    enabled: !!id,
  });
}

export function useCreateRecurring() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRecurringInput) => createRecurring(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.list }),
  });
}

export function useUpdateRecurring() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateRecurringInput }) =>
      updateRecurring(id, input),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
      qc.invalidateQueries({ queryKey: KEYS.list });
    },
  });
}

export function useDeleteRecurring() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteRecurring(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.list }),
  });
}
