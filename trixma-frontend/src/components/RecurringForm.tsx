import { StyleSheet, View } from 'react-native';
import { Card, IconButton, SegmentedButtons, Switch, Text, TextInput, HelperText, useTheme } from 'react-native-paper';
import { Controller, useFieldArray, useForm, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';

import { Input } from './ui/Input';
import { Button } from './ui/Button';
import { ClientPicker } from './ClientPicker';
import { DateField } from './DateField';
import { ProductPicker } from './ProductPicker';
import {
  defaultRecurringForm,
  emptyRecurringItem,
  recurringFormSchema,
  type RecurringFormInput,
} from '../schemas/recurring.schema';
import { formatMoney } from '../utils/format';
import type { Product } from '../api/products.api';

interface RecurringFormProps {
  defaults?: RecurringFormInput;
  isNew?: boolean;
  currency: string;
  submitLabel: string;
  loading?: boolean;
  onSubmit: (input: RecurringFormInput) => void;
}

export function RecurringForm({
  defaults,
  isNew,
  currency,
  submitLabel,
  loading,
  onSubmit,
}: RecurringFormProps) {
  const theme = useTheme();
  const { control, handleSubmit, setValue, formState: { isValid, isDirty, errors } } = useForm<RecurringFormInput>({
    resolver: zodResolver(recurringFormSchema),
    mode: 'onChange',
    defaultValues: defaults ?? defaultRecurringForm(),
  });

  return (
    <>
      <SectionTitle theme={theme}>Client & schedule</SectionTitle>
      <Card mode="outlined" style={styles.section}>
        <Card.Content style={styles.sectionContent}>
          <Controller
            control={control}
            name="clientId"
            render={({ field, fieldState }) => (
              <ClientPicker
                selectedId={field.value}
                onSelect={(id) => field.onChange(id)}
                error={fieldState.error?.message}
              />
            )}
          />

          <View style={styles.block}>
            <Text variant="labelSmall" style={[styles.miniLabel, { color: theme.colors.onSurfaceVariant }]}>
              CADENCE
            </Text>
            <Controller
              control={control}
              name="cadence"
              render={({ field }) => (
                <SegmentedButtons
                  value={field.value}
                  onValueChange={field.onChange}
                  buttons={[
                    { value: 'weekly', label: 'Weekly' },
                    { value: 'monthly', label: 'Monthly' },
                    { value: 'quarterly', label: 'Quarter' },
                    { value: 'yearly', label: 'Yearly' },
                  ]}
                />
              )}
            />
          </View>

          <Controller
            control={control}
            name="startDate"
            render={({ field, fieldState }) => (
              <DateField
                value={field.value}
                onChange={field.onChange}
                label="Start date *"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="endDate"
            render={({ field, fieldState }) => (
              <DateField
                value={field.value}
                onChange={field.onChange}
                label="End date (blank = never)"
                clearable
                error={fieldState.error?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="active"
            render={({ field }) => (
              <View style={[styles.activeRow, { backgroundColor: theme.colors.surfaceVariant }]}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyMedium" style={{ fontWeight: '600' }}>Active</Text>
                  <Text variant="bodySmall" style={{ opacity: 0.7, color: theme.colors.onSurfaceVariant }}>
                    Pause without losing setup.
                  </Text>
                </View>
                <Switch value={field.value} onValueChange={field.onChange} />
              </View>
            )}
          />
        </Card.Content>
      </Card>

      <SectionTitle theme={theme}>Line items</SectionTitle>
      <Card mode="outlined" style={styles.section}>
        <Card.Content style={styles.sectionContent}>
          <ItemsBlock control={control} setValue={setValue} currency={currency} />
        </Card.Content>
      </Card>

      <SectionTitle theme={theme}>Discount & tax</SectionTitle>
      <Card mode="outlined" style={styles.section}>
        <Card.Content style={styles.sectionContent}>
          <View style={styles.block}>
            <Text variant="labelSmall" style={[styles.miniLabel, { color: theme.colors.onSurfaceVariant }]}>
              DISCOUNT
            </Text>
            <Controller
              control={control}
              name="discountType"
              render={({ field }) => (
                <SegmentedButtons
                  value={field.value}
                  onValueChange={field.onChange}
                  buttons={[
                    { value: 'none', label: 'None' },
                    { value: 'percentage', label: '%' },
                    { value: 'fixed', label: 'Fixed' },
                  ]}
                />
              )}
            />
            <DiscountValueInput control={control} />
          </View>
          <Input
            control={control}
            name="taxRate"
            label="Tax rate (%) — leave blank for none"
            keyboardType="decimal-pad"
          />
        </Card.Content>
      </Card>

      <SectionTitle theme={theme}>Terms & notes</SectionTitle>
      <Card mode="outlined" style={styles.section}>
        <Card.Content style={styles.sectionContent}>
          <Input control={control} name="terms" label="Terms" multiline numberOfLines={2} />
          <Input control={control} name="notes" label="Notes for client" multiline numberOfLines={3} />
        </Card.Content>
      </Card>

      {typeof errors.items?.message === 'string' && (
        <Text style={[styles.formError, { color: theme.colors.error }]}>{errors.items.message}</Text>
      )}

      <Button
        label={submitLabel}
        icon="check"
        onPress={handleSubmit(onSubmit)}
        loading={loading}
        disabled={!isValid || (!isNew && !isDirty)}
        style={{ marginTop: 8 }}
      />
    </>
  );
}

function SectionTitle({ theme, children }: { theme: { colors: { onSurfaceVariant: string } }; children: string }) {
  return (
    <Text
      variant="labelMedium"
      style={[
        { letterSpacing: 0.6, fontWeight: '600', marginTop: 8, marginBottom: -4 },
        { color: theme.colors.onSurfaceVariant },
      ]}
    >
      {children.toUpperCase()}
    </Text>
  );
}

function DiscountValueInput({ control }: { control: Control<RecurringFormInput> }) {
  const dt = useWatch({ control, name: 'discountType' });
  if (dt === 'none') return null;
  return (
    <Input
      control={control}
      name="discountValue"
      label={dt === 'percentage' ? 'Discount (%)' : 'Discount amount'}
      keyboardType="decimal-pad"
    />
  );
}

interface ItemsBlockProps {
  control: Control<RecurringFormInput>;
  setValue: UseFormSetValue<RecurringFormInput>;
  currency: string;
}

function ItemsBlock({ control, setValue, currency }: ItemsBlockProps) {
  const theme = useTheme();
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const [pickerForIndex, setPickerForIndex] = useState<number | null>(null);

  const items = useWatch({ control, name: 'items' }) ?? [];
  const grandTotal = items.reduce((sum, it) => {
    const q = parseFloat(it?.quantity ?? '0');
    const p = parseFloat(it?.price ?? '0');
    return sum + (Number.isFinite(q) && Number.isFinite(p) ? q * p : 0);
  }, 0);

  const fillFromProduct = (index: number, product: Product) => {
    setValue(`items.${index}.itemName`, product.name, { shouldValidate: true, shouldDirty: true });
    setValue(`items.${index}.price`, String(parseFloat(product.price)), { shouldValidate: true, shouldDirty: true });
  };

  return (
    <View style={styles.itemsBlock}>
      {fields.map((field, index) => (
        <Card key={field.id} mode="outlined" style={styles.itemCard}>
          <Card.Content style={styles.itemContent}>
            <View style={styles.itemHeader}>
              <Text variant="labelMedium" style={styles.itemLabel}>ITEM {index + 1}</Text>
              <View style={{ flexDirection: 'row' }}>
                <IconButton
                  icon="folder-search-outline"
                  size={20}
                  onPress={() => setPickerForIndex(index)}
                />
                {fields.length > 1 && (
                  <IconButton icon="trash-can-outline" size={20} onPress={() => remove(index)} />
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
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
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
              <View style={{ flex: 1 }}>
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
          </Card.Content>
        </Card>
      ))}
      <Button
        label="Add item"
        mode="outlined"
        icon="plus"
        onPress={() => append(emptyRecurringItem())}
      />
      <View style={[styles.totalRow, { borderTopColor: theme.colors.outlineVariant }]}>
        <Text variant="titleMedium" style={styles.bold}>Per-cycle total</Text>
        <Text variant="titleMedium" style={styles.bold}>{formatMoney(grandTotal, currency)}</Text>
      </View>

      <ProductPicker
        visible={pickerForIndex !== null}
        currency={currency}
        onDismiss={() => setPickerForIndex(null)}
        onSelect={(product) => {
          if (pickerForIndex !== null) fillFromProduct(pickerForIndex, product);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderRadius: 16 },
  sectionContent: { gap: 8, paddingVertical: 12 },
  block: { gap: 6, marginVertical: 4 },
  miniLabel: { letterSpacing: 0.5, fontWeight: '600' },
  activeRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, gap: 12,
    marginTop: 4,
  },
  itemsBlock: { gap: 12 },
  itemsHeading: { letterSpacing: 0.5, opacity: 0.6 },
  itemCard: { backgroundColor: 'transparent' },
  itemContent: { gap: 8, paddingVertical: 8 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemLabel: { opacity: 0.7, letterSpacing: 0.5 },
  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderTopWidth: 1, paddingTop: 12, marginTop: 4,
  },
  bold: { fontWeight: '700' },
  formError: { textAlign: 'center', marginTop: 4 },
});
