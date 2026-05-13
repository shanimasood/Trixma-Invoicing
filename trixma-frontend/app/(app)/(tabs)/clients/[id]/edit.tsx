import { useState } from 'react';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '../../../../../src/components/ui/Screen';
import { Button } from '../../../../../src/components/ui/Button';
import { ClientForm } from '../../../../../src/components/ClientForm';
import { ErrorState, LoadingState } from '../../../../../src/components/ui/StateViews';
import { useClient, useUpdateClient } from '../../../../../src/hooks/useClients';
import { extractErrorMessage } from '../../../../../src/api/client';
import { showError } from '../../../../../src/store/snackbar.store';
import {
  isLocalFileUri,
  toClientApiInput,
  type ClientFormInput,
} from '../../../../../src/schemas/client.schema';
import { uploadImage } from '../../../../../src/api/uploads.api';

export default function EditClientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const client = useClient(id);
  const update = useUpdateClient();
  const [uploading, setUploading] = useState(false);

  const onSubmit = async (form: ClientFormInput) => {
    let payload = toClientApiInput(form);

    if (isLocalFileUri(form.avatarUrl)) {
      setUploading(true);
      try {
        const url = await uploadImage(form.avatarUrl);
        payload = { ...payload, avatarUrl: url };
      } catch (err) {
        setUploading(false);
        showError(extractErrorMessage(err, 'Photo upload failed'));
        return;
      }
      setUploading(false);
    }

    update.mutate(
      { id: id!, input: payload },
      {
        onSuccess: () => router.back(),
        onError: (err) => showError(extractErrorMessage(err, 'Could not save changes')),
      },
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Edit client' }} />
      <Screen scroll>
        {client.isLoading ? (
          <LoadingState />
        ) : client.isError ? (
          <>
            <ErrorState
              message={extractErrorMessage(client.error)}
              onRetry={() => client.refetch()}
            />
            <Button label="Back to clients" mode="outlined" onPress={() => router.replace('/clients')} />
          </>
        ) : client.data ? (
          <ClientForm
            defaults={{
              name: client.data.name,
              code: client.data.code ?? '',
              email: client.data.email ?? '',
              phone: client.data.phone ?? '',
              address: client.data.address ?? '',
              avatarUrl: client.data.avatarUrl ?? '',
            }}
            submitLabel="Save changes"
            loading={uploading || update.isPending}
            onSubmit={onSubmit}
          />
        ) : null}
      </Screen>
    </>
  );
}
