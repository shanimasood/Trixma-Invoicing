import { Alert } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { Button } from '../../../../src/components/ui/Button';
import { RecurringForm } from '../../../../src/components/RecurringForm';
import { ErrorState, LoadingState } from '../../../../src/components/ui/StateViews';
import { useAuth } from '../../../../src/hooks/useAuth';
import { useDeleteRecurring, useRecurring, useUpdateRecurring } from '../../../../src/hooks/useRecurring';
import { extractErrorMessage } from '../../../../src/api/client';
import { showError, showSnackbar } from '../../../../src/store/snackbar.store';
import { toRecurringApiInput, type RecurringFormInput } from '../../../../src/schemas/recurring.schema';
import type { RecurringInvoice } from '../../../../src/api/recurring.api';

function detailToForm(r: RecurringInvoice): RecurringFormInput {
  const num = (n: number) => String(n);
  const numOrBlank = (n: number) => (n === 0 ? '' : num(n));
  return {
    clientId: r.clientId,
    cadence: r.cadence,
    startDate: r.startDate.slice(0, 10),
    endDate: r.endDate ? r.endDate.slice(0, 10) : '',
    active: r.active,
    discountType: r.discountType,
    discountValue: r.discountType === 'none' ? '' : numOrBlank(parseFloat(r.discountValue)),
    taxRate: numOrBlank(parseFloat(r.taxRate)),
    terms: r.terms ?? '',
    notes: r.notes ?? '',
    items: r.items.map((it) => ({
      itemName: it.itemName,
      quantity: num(it.quantity),
      price: num(it.price),
    })),
  };
}

export default function EditRecurringScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const recurring = useRecurring(id);
  const update = useUpdateRecurring();
  const del = useDeleteRecurring();

  const onDelete = () => {
    Alert.alert('Delete recurring template?', 'No more invoices will be auto-generated.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          del.mutate(id!, {
            onSuccess: () => router.back(),
            onError: (err) => showError(extractErrorMessage(err, 'Could not delete')),
          }),
      },
    ]);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Recurring invoice' }} />
      <Screen scroll>
        {recurring.isLoading ? (
          <LoadingState />
        ) : recurring.isError ? (
          <>
            <ErrorState
              message={extractErrorMessage(recurring.error)}
              onRetry={() => recurring.refetch()}
            />
            <Button label="Back" mode="outlined" onPress={() => router.replace('/profile/recurring')} />
          </>
        ) : recurring.data ? (
          <>
            <RecurringForm
              defaults={detailToForm(recurring.data)}
              currency={user?.currency ?? 'USD'}
              submitLabel="Save changes"
              loading={update.isPending}
              onSubmit={(form) =>
                update.mutate(
                  { id: id!, input: toRecurringApiInput(form) },
                  {
                    onSuccess: () => router.back(),
                    onError: (err) => showError(extractErrorMessage(err, 'Could not save')),
                  },
                )
              }
            />
            <Button
              label="Delete template"
              mode="outlined"
              loading={del.isPending}
              onPress={onDelete}
            />
          </>
        ) : null}
      </Screen>
    </>
  );
}
