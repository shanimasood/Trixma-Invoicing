import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deletePayment,
  listPayments,
  recordPayment,
  type RecordPaymentInput,
} from '../api/payments.api';

const KEYS = {
  list: (invoiceId: string) => ['payments', invoiceId] as const,
};

function invalidateAfterPaymentChange(
  qc: ReturnType<typeof useQueryClient>,
  invoiceId: string,
) {
  qc.invalidateQueries({ queryKey: KEYS.list(invoiceId) });
  // Detail shows status + amountPaid + balance — must refresh after a payment.
  qc.invalidateQueries({ queryKey: ['invoices', 'detail', invoiceId] });
  // Events feed shows the new payment_recorded / payment_deleted entry.
  qc.invalidateQueries({ queryKey: ['invoices', 'events', invoiceId] });
  // Dashboard outstanding/paid sums change too.
  qc.invalidateQueries({ queryKey: ['dashboard'] });
  // List view shows status which may have flipped to/from 'paid'.
  qc.invalidateQueries({ queryKey: ['invoices', 'list'] });
}

export function usePaymentsList(invoiceId: string | undefined) {
  return useQuery({
    queryKey: invoiceId ? KEYS.list(invoiceId) : ['payments', 'noop'],
    queryFn: () => listPayments(invoiceId as string),
    enabled: !!invoiceId,
  });
}

export function useRecordPayment(invoiceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RecordPaymentInput) => recordPayment(invoiceId, input),
    onSuccess: () => invalidateAfterPaymentChange(qc, invoiceId),
  });
}

export function useDeletePayment(invoiceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (paymentId: string) => deletePayment(invoiceId, paymentId),
    onSuccess: () => invalidateAfterPaymentChange(qc, invoiceId),
  });
}
