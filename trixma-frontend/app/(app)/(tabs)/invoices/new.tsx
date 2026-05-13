import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { InvoiceForm } from '../../../../src/components/InvoiceForm';
import { useAuth } from '../../../../src/hooks/useAuth';
import { useCreateInvoice } from '../../../../src/hooks/useInvoices';
import { extractErrorMessage } from '../../../../src/api/client';
import { showError } from '../../../../src/store/snackbar.store';
import { defaultInvoiceForm, toInvoiceApiInput } from '../../../../src/schemas/invoice.schema';
import type { DocumentType } from '../../../../src/api/invoices.api';

const TYPE_TITLE: Record<DocumentType, string> = {
  invoice: 'New invoice',
  estimate: 'New estimate',
  credit_note: 'New credit note',
};

const SUBMIT_LABEL: Record<DocumentType, string> = {
  invoice: 'Create invoice',
  estimate: 'Create estimate',
  credit_note: 'Create credit note',
};

export default function NewInvoiceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string }>();
  const { user } = useAuth();
  const create = useCreateInvoice();

  const requested = (params.type ?? 'invoice') as DocumentType;
  const docType: DocumentType =
    requested === 'estimate' || requested === 'credit_note' ? requested : 'invoice';

  return (
    <>
      <Stack.Screen options={{ title: TYPE_TITLE[docType] }} />
      <Screen scroll>
        <InvoiceForm
          defaults={defaultInvoiceForm(docType)}
          isNew
          currency={user?.currency ?? 'USD'}
          submitLabel={SUBMIT_LABEL[docType]}
          loading={create.isPending}
          onSubmit={(form) =>
            create.mutate(toInvoiceApiInput(form), {
              onSuccess: (invoice) => router.replace(`/invoices/${invoice.id}`),
              onError: (err) =>
                showError(extractErrorMessage(err, `Could not create ${docType}`)),
            })
          }
        />
      </Screen>
    </>
  );
}
