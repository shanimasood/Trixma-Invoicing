import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  billExpenses,
  createExpense,
  deleteExpense,
  listExpenses,
  updateExpense,
  type CreateExpenseInput,
  type ListExpenseFilters,
  type UpdateExpenseInput,
} from '../api/expenses.api';

const KEY = ['expenses'] as const;

export function useExpensesList(filters: ListExpenseFilters = {}) {
  return useQuery({
    queryKey: [...KEY, filters],
    queryFn: () => listExpenses(filters),
  });
}

function invalidate(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: KEY });
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExpenseInput) => createExpense(input),
    onSuccess: () => invalidate(qc),
  });
}

export function useUpdateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateExpenseInput }) =>
      updateExpense(id, input),
    onSuccess: () => invalidate(qc),
  });
}

export function useDeleteExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: () => invalidate(qc),
  });
}

export function useBillExpenses() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (expenseIds: string[]) => billExpenses(expenseIds),
    onSuccess: () => {
      invalidate(qc);
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
