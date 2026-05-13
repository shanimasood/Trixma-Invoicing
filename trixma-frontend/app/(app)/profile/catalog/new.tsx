
import { Stack, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { ProductForm } from '../../../../src/components/ProductForm';
import { useCreateProduct } from '../../../../src/hooks/useProducts';
import { extractErrorMessage } from '../../../../src/api/client';
import { showError, showSnackbar } from '../../../../src/store/snackbar.store';
import { toProductApiInput } from '../../../../src/schemas/product.schema';

export default function NewProductScreen() {
  const router = useRouter();
  const create = useCreateProduct();

  return (
    <>
      <Stack.Screen options={{ title: 'New product' }} />
      <Screen scroll>
        <ProductForm
          submitLabel="Create"
          loading={create.isPending}
          onSubmit={(form) =>
            create.mutate(toProductApiInput(form), {
              onSuccess: () => router.back(),
              onError: (err) => showError(extractErrorMessage(err, 'Could not create')),
            })
          }
        />
      </Screen>
    </>
  );
}
