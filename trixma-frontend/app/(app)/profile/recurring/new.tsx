
import { Stack, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { RecurringForm } from '../../../../src/components/RecurringForm';
import { useAuth } from '../../../../src/hooks/useAuth';
import { useCreateRecurring } from '../../../../src/hooks/useRecurring';
import { extractErrorMessage } from '../../../../src/api/client';
import { showError, showSnackbar } from '../../../../src/store/snackbar.store';
import { toRecurringApiInput } from '../../../../src/schemas/recurring.schema';

export default function NewRecurringScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const create = useCreateRecurring();

  return (
    <>
      <Stack.Screen options={{ title: 'New recurring invoice' }} />
      <Screen scroll>
        <RecurringForm
          isNew
          currency={user?.currency ?? 'USD'}
          submitLabel="Create"
          loading={create.isPending}
          onSubmit={(form) =>
            create.mutate(toRecurringApiInput(form), {
              onSuccess: () => router.back(),
              onError: (err) => showError(extractErrorMessage(err, 'Could not create')),
            })
          }
        />
      </Screen>
    </>
  );
}
