import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, IconButton, Text, useTheme } from 'react-native-paper';
import {
  Controller,
  useFieldArray,
  useWatch,
  type Control,
  type UseFormSetValue,
} from 'react-hook-form';
import { TextInput, HelperText } from 'react-native-paper';
import { Button } from './ui/Button';
import { ProductPicker } from './ProductPicker';
import type { InvoiceFormInput } from '../schemas/invoice.schema';
import { emptyItem } from '../schemas/invoice.schema';
import { formatMoney } from '../utils/format';
import type { Product } from '../api/products.api';

interface LineItemEditorProps {
  control: Control<InvoiceFormInput>;
  setValue: UseFormSetValue<InvoiceFormInput>;
  currency: string;
}

export function LineItemEditor({ control, setValue, currency }: LineItemEditorProps) {
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const theme = useTheme();
  // Tracks which row is currently asking the catalog picker to open.
  const [pickerForIndex, setPickerForIndex] = useState<number | null>(null);

  const fillFromProduct = (index: number, product: Product) => {
    setValue(`items.${index}.itemName`, product.name, { shouldValidate: true, shouldDirty: true });
    setValue(`items.${index}.price`, String(parseFloat(product.price)), { shouldValidate: true, shouldDirty: true });
  };

  const items = useWatch({ control, name: 'items' }) ?? [];
  const grandTotal = items.reduce((sum, it) => {
    const q = parseFloat(it?.quantity ?? '0');
    const p = parseFloat(it?.price ?? '0');
    return sum + (Number.isFinite(q) && Number.isFinite(p) ? q * p : 0);
  }, 0);

  return (
    <View style={styles.wrap}>
      <Text variant="titleSmall" style={styles.heading}>ITEMS</Text>

      {fields.map((field, index) => (
        <ItemRow
          key={field.id}
          control={control}
          index={index}
          currency={currency}
          canRemove={fields.length > 1}
          onRemove={() => remove(index)}
          onPickFromCatalog={() => setPickerForIndex(index)}
        />
      ))}

      <Button
        label="Add item"
        mode="outlined"
        icon="plus"
        onPress={() => append(emptyItem())}
      />

      <ProductPicker
        visible={pickerForIndex !== null}
        currency={currency}
        onDismiss={() => setPickerForIndex(null)}
        onSelect={(product) => {
          if (pickerForIndex !== null) fillFromProduct(pickerForIndex, product);
        }}
      />

      <View style={[styles.totalRow, { borderTopColor: theme.colors.outlineVariant }]}>
        <Text variant="titleMedium" style={styles.bold}>Total</Text>
        <Text variant="titleMedium" style={styles.bold}>
          {formatMoney(grandTotal, currency)}
        </Text>
      </View>
    </View>
  );
}

interface ItemRowProps {
  control: Control<InvoiceFormInput>;
  index: number;
  currency: string;
  canRemove: boolean;
  onRemove: () => void;
  onPickFromCatalog: () => void;
}

function ItemRow({ control, index, currency, canRemove, onRemove, onPickFromCatalog }: ItemRowProps) {
  const theme = useTheme();
  const watched = useWatch({ control, name: `items.${index}` });
  const q = parseFloat(watched?.quantity ?? '0');
  const p = parseFloat(watched?.price ?? '0');
  const lineTotal = Number.isFinite(q) && Number.isFinite(p) ? q * p : 0;

  return (
    <Card mode="outlined" style={styles.card}>
      <Card.Content style={styles.cardContent}>
        <View style={styles.rowHeader}>
          <Text variant="labelMedium" style={styles.rowLabel}>ITEM {index + 1}</Text>
          <View style={{ flexDirection: 'row' }}>
            <IconButton icon="folder-search-outline" size={20} onPress={onPickFromCatalog} />
            {canRemove && (
              <IconButton icon="trash-can-outline" size={20} onPress={onRemove} />
            )}
          </View>
        </View>

        <Controller
          control={control}
          name={`items.${index}.itemName`}
          render={({ field, fieldState }) => (
            <View>
              <TextInput
                mode="outlined"
                label="Description"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={!!fieldState.error}
              />
              <HelperText type="error" visible={!!fieldState.error}>
                {fieldState.error?.message ?? ' '}
              </HelperText>
            </View>
          )}
        />

        <View style={styles.qtyRow}>
          <View style={styles.qtyField}>
            <Controller
              control={control}
              name={`items.${index}.quantity`}
              render={({ field, fieldState }) => (
                <View>
                  <TextInput
                    mode="outlined"
                    label="Qty"
                    keyboardType="decimal-pad"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={!!fieldState.error}
                  />
                  <HelperText type="error" visible={!!fieldState.error}>
                    {fieldState.error?.message ?? ' '}
                  </HelperText>
                </View>
              )}
            />
          </View>
          <View style={styles.qtyField}>
            <Controller
              control={control}
              name={`items.${index}.price`}
              render={({ field, fieldState }) => (
                <View>
                  <TextInput
                    mode="outlined"
                    label="Price"
                    keyboardType="decimal-pad"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={!!fieldState.error}
                  />
                  <HelperText type="error" visible={!!fieldState.error}>
                    {fieldState.error?.message ?? ' '}
                  </HelperText>
                </View>
              )}
            />
          </View>
        </View>

        <View style={styles.lineTotalRow}>
          <Text variant="bodySmall" style={styles.dim}>Line total</Text>
          <Text variant="bodyMedium" style={[styles.bold, { color: theme.colors.primary }]}>
            {formatMoney(lineTotal, currency)}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, marginVertical: 8 },
  heading: { letterSpacing: 0.5, opacity: 0.6 },
  card: { backgroundColor: 'transparent' },
  cardContent: { gap: 8, paddingVertical: 8 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { opacity: 0.7, letterSpacing: 0.5 },
  qtyRow: { flexDirection: 'row', gap: 12 },
  qtyField: { flex: 1 },
  lineTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dim: { opacity: 0.6 },
  bold: { fontWeight: '700' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    // borderTopColor injected inline from theme (outlineVariant)
    paddingTop: 12,
    marginTop: 4,
  },
});
