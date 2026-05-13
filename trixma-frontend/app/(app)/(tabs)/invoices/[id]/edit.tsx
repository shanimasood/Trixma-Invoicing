import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '../../../../../src/components/ui/Screen';
import { InvoiceForm } from '../../../../../src/components/InvoiceForm';
import { ErrorState, LoadingState } from '../../../../../src/components/ui/StateViews';
import { useAuth } from '../../../../../src/hooks/useAuth';
import { useInvoice, useUpdateInvoice } from '../../../../../src/hooks/useInvoices';
import { extractErrorMessage } from '../../../../../src/api/client';
import { showError } from '../../../../../src/store/snackbar.store';
import { toInvoiceApiInput, type InvoiceFormInput } from '../../../../../src/schemas/invoice.schema';
import type { InvoiceDetail } from '../../../../../src/api/invoices.api';

function detailToForm(invoice: InvoiceDetail): InvoiceFormInput {
  // Decimal columns serialize as strings; normalize trailing zeros for UX
  // and blank out '0' for tax/discount so the placeholder shows.
  const num = (s: string) => String(parseFloat(s));
  const numOrBlank = (s: string) => (parseFloat(s) === 0 ? '' : num(s));

  return {
    clientId: invoice.clientId,
    documentType: invoice.documentType,
    invoiceNumber: invoice.invoiceNumber,
    status: invoice.status,
    dueDate: invoice.dueDate ? invoice.dueDate.slice(0, 10) : '',
    discountType: invoice.discountType,
    discountValue:
      invoice.discountType === 'none' ? '' : numOrBlank(invoice.discountValue),
    taxRate: numOrBlank(invoice.taxRate),
    terms: invoice.terms ?? '',
    notes: invoice.notes ?? '',
    currency: invoice.currency ?? '',
    items: invoice.items
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((item) => ({
        itemName: item.itemName,
        quantity: num(item.quantity),
        price: num(item.price),
      })),
  };
}

export default function EditInvoiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const invoice = useInvoice(id);
  const update = useUpdateInvoice();

  return (
    <>
      <Stack.Screen options={{ title: 'Edit invoice' }} />
      <Screen scroll>
        {invoice.isLoading ? (
          <LoadingState />
        ) : invoice.isError ? (
          <ErrorState
            message={extractErrorMessage(invoice.error)}
            onRetry={() => invoice.refetch()}
          />
        ) : invoice.data ? (
          <InvoiceForm
            defaults={detailToForm(invoice.data)}
            currency={user?.currency ?? 'USD'}
            submitLabel="Save changes"
            loading={update.isPending}
            onSubmit={(form) =>
              update.mutate(
                { id: id!, input: toInvoiceApiInput(form) },
                {
                  onSuccess: () => router.back(),
                  onError: (err) =>
                    showError(extractErrorMessage(err, 'Could not save changes')),
                },
              )
            }
          />
        ) : null}
      </Screen>
    </>
  );
}
