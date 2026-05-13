import { useState } from 'react';
import { Stack, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { ClientForm } from '../../../../src/components/ClientForm';
import { useCreateClient } from '../../../../src/hooks/useClients';
import { extractErrorMessage } from '../../../../src/api/client';
import { showError } from '../../../../src/store/snackbar.store';
import { isLocalFileUri, toClientApiInput, type ClientFormInput } from '../../../../src/schemas/client.schema';
import { uploadImage } from '../../../../src/api/uploads.api';

export default function NewClientScreen() {
  const router = useRouter();
  const create = useCreateClient();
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

    create.mutate(payload, {
      onSuccess: (client) => router.replace(`/clients/${client.id}`),
      onError: (err) => showError(extractErrorMessage(err, 'Could not create client')),
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: 'New client' }} />
      <Screen scroll>
        <ClientForm
          submitLabel="Create client"
          loading={uploading || create.isPending}
          onSubmit={onSubmit}
        />
      </Screen>
    </>
  );
}
