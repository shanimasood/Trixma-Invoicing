import { useState } from 'react';
import { Alert, View } from 'react-native';
import {
  Button as PaperButton,
  Card,
  Dialog,
  HelperText,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { Button } from '../../../../src/components/ui/Button';
import { ProductForm } from '../../../../src/components/ProductForm';
import { ErrorState, LoadingState } from '../../../../src/components/ui/StateViews';
import {
  useAdjustStock,
  useDeleteProduct,
  useProduct,
  useUpdateProduct,
} from '../../../../src/hooks/useProducts';
import { extractErrorMessage } from '../../../../src/api/client';
import { showError, showSnackbar } from '../../../../src/store/snackbar.store';
import { toProductApiInput } from '../../../../src/schemas/product.schema';

export default function EditProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const product = useProduct(id);
  const update = useUpdateProduct();
  const del = useDeleteProduct();
  const adjust = useAdjustStock();
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);

  const onDelete = () => {
    Alert.alert('Delete product?', 'This cannot be undone.', [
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
      <Stack.Screen options={{ title: product.data?.name ?? 'Product' }} />
      <Screen scroll>
        {product.isLoading ? (
          <LoadingState />
        ) : product.isError ? (
          <>
            <ErrorState
              message={extractErrorMessage(product.error)}
              onRetry={() => product.refetch()}
            />
            <Button
              label="Back to catalog"
              mode="outlined"
              onPress={() => router.replace('/profile/catalog')}
            />
          </>
        ) : product.data ? (
          <>
            {product.data.trackStock && (
              <Card mode="outlined">
                <Card.Content>
                  <Text variant="titleSmall" style={{ opacity: 0.6, letterSpacing: 0.5 }}>
                    STOCK
                  </Text>
                  <Text variant="headlineSmall" style={{ fontWeight: '700', marginTop: 4 }}>
                    {parseFloat(product.data.stockOnHand)} {product.data.unit ?? ''}
                  </Text>
                  <Text variant="bodySmall" style={{ opacity: 0.7 }}>
                    Threshold: {parseFloat(product.data.lowStockThreshold)}
                  </Text>
                  <Button
                    label="Adjust stock"
                    mode="contained-tonal"
                    icon="package-variant"
                    onPress={() => setAdjustDialogOpen(true)}
                  />
                </Card.Content>
              </Card>
            )}

            <ProductForm
              defaults={{
                name: product.data.name,
                description: product.data.description ?? '',
                price: String(parseFloat(product.data.price)),
                unit: product.data.unit ?? '',
                active: product.data.active,
                trackStock: product.data.trackStock,
                stockOnHand: String(parseFloat(product.data.stockOnHand)),
                lowStockThreshold: String(parseFloat(product.data.lowStockThreshold)),
              }}
              submitLabel="Save changes"
              loading={update.isPending}
              onSubmit={(form) =>
                update.mutate(
                  { id: id!, input: toProductApiInput(form) },
                  {
                    onSuccess: () => router.back(),
                    onError: (err) => showError(extractErrorMessage(err, 'Could not save')),
                  },
                )
              }
            />
            <Button
              label="Delete product"
              mode="outlined"
              loading={del.isPending}
              onPress={onDelete}
            />
          </>
        ) : null}
      </Screen>

      {product.data && (
        <AdjustStockDialog
          visible={adjustDialogOpen}
          loading={adjust.isPending}
          onDismiss={() => setAdjustDialogOpen(false)}
          onSubmit={(delta, reason) =>
            adjust.mutate(
              { id: id!, delta, reason },
              {
                onSuccess: () => setAdjustDialogOpen(false),
                onError: (err) =>
                  showError(extractErrorMessage(err, 'Could not adjust stock')),
              },
            )
          }
        />
      )}
    </>
  );
}

interface AdjustStockDialogProps {
  visible: boolean;
  loading: boolean;
  onDismiss: () => void;
  onSubmit: (delta: number, reason?: string) => void;
}

function AdjustStockDialog({ visible, loading, onDismiss, onSubmit }: AdjustStockDialogProps) {
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const num = parseFloat(delta);
  const valid = Number.isFinite(num) && num !== 0 && /^-?\d+(\.\d{1,2})?$/.test(delta);

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>Adjust stock</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodySmall" style={{ opacity: 0.7, marginBottom: 8 }}>
            Use a positive number to add stock (received goods), negative to subtract (sold / lost / used).
          </Text>
          <View style={{ gap: 4 }}>
            <TextInput
              mode="outlined"
              label="Delta (e.g. 12 or -3)"
              keyboardType="numbers-and-punctuation"
              value={delta}
              onChangeText={setDelta}
            />
            <HelperText type="error" visible={!!delta && !valid}>
              Number with up to 2 decimals, must be non-zero.
            </HelperText>
            <TextInput
              mode="outlined"
              label="Reason (optional)"
              value={reason}
              onChangeText={setReason}
            />
          </View>
        </Dialog.Content>
        <Dialog.Actions>
          <PaperButton onPress={onDismiss}>Cancel</PaperButton>
          <PaperButton
            mode="contained"
            loading={loading}
            disabled={!valid}
            onPress={() => onSubmit(num, reason.trim() || undefined)}
          >
            Apply
          </PaperButton>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
