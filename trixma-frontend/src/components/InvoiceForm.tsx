import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Divider, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Input } from './ui/Input';
import { Button } from './ui/Button';
import { ClientPicker } from './ClientPicker';
import { DateField } from './DateField';
import { LineItemEditor } from './LineItemEditor';
import {
  defaultInvoiceForm,
  invoiceFormSchema,
  type InvoiceFormInput,
} from '../schemas/invoice.schema';
import { formatMoney } from '../utils/format';
import { getNextInvoiceNumber } from '../api/invoices.api';

interface InvoiceFormProps {
  defaults?: InvoiceFormInput;
  // True when filling out a brand-new document (auto-prefill the number, show
  // the "Auto-filled" caption, ignore dirty-check on the submit button).
  // False when editing an existing invoice (keep its number, gate submit on dirty).
  isNew?: boolean;
  currency: string;
  submitLabel: string;
  loading?: boolean;
  onSubmit: (input: InvoiceFormInput) => void;
}

export function InvoiceForm({
  defaults,
  isNew,
  currency,
  submitLabel,
  loading,
  onSubmit,
}: InvoiceFormProps) {
  const theme = useTheme();
  const { control, handleSubmit, getValues, setValue, formState: { isValid, isDirty, errors } } = useForm<InvoiceFormInput>({
    resolver: zodResolver(invoiceFormSchema),
    mode: 'onChange',
    defaultValues: defaults ?? defaultInvoiceForm(),
  });

  const clientId = useWatch({ control, name: 'clientId' });
  const documentType = useWatch({ control, name: 'documentType' });
  const overrideCurrency = useWatch({ control, name: 'currency' });
  const effectiveCurrency =
    overrideCurrency && /^[A-Z]{3}$/.test(overrideCurrency) ? overrideCurrency : currency;
  const lastAutoFilledKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isNew) return;
    if (!clientId) return;
    const key = `${documentType}::${clientId}`;
    if (lastAutoFilledKeyRef.current === key) return;
    if ((getValues('invoiceNumber') ?? '').trim() !== '') return;

    let cancelled = false;
    getNextInvoiceNumber(clientId, documentType)
      .then((number) => {
        if (cancelled) return;
        if ((getValues('invoiceNumber') ?? '').trim() !== '') return;
        setValue('invoiceNumber', number, { shouldValidate: true, shouldDirty: false });
        lastAutoFilledKeyRef.current = key;
      })
      .catch(() => { /* silent — user can type manually */ });

    return () => { cancelled = true; };
  }, [clientId, documentType, isNew, getValues, setValue]);

  return (
    <>
      <SectionTitle>Client & document</SectionTitle>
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

          <Input
            control={control}
            name="invoiceNumber"
            label="Invoice number"
            autoCapitalize="characters"
          />
          {isNew && (
            <Text variant="bodySmall" style={styles.caption}>
              Auto-filled when you pick a client — feel free to override.
            </Text>
          )}

          <Controller
            control={control}
            name="dueDate"
            render={({ field, fieldState }) => (
              <DateField
                value={field.value}
                onChange={field.onChange}
                label="Due date"
                clearable
                error={fieldState.error?.message}
              />
            )}
          />

          <Input
            control={control}
            name="currency"
            label="Currency override (leave blank for default)"
            autoCapitalize="characters"
            maxLength={3}
            placeholder={currency}
          />
        </Card.Content>
      </Card>

      <SectionTitle>Line items</SectionTitle>
      <Card mode="outlined" style={styles.section}>
        <Card.Content style={styles.sectionContent}>
          <LineItemEditor control={control} setValue={setValue} currency={effectiveCurrency} />
        </Card.Content>
      </Card>

      <SectionTitle>Discount & tax</SectionTitle>
      <Card mode="outlined" style={styles.section}>
        <Card.Content style={styles.sectionContent}>
          <DiscountAndTaxSection control={control} />
        </Card.Content>
      </Card>

      <TotalsPreview control={control} currency={effectiveCurrency} />

      <SectionTitle>Terms & notes</SectionTitle>
      <Card mode="outlined" style={styles.section}>
        <Card.Content style={styles.sectionContent}>
          <Input
            control={control}
            name="terms"
            label="Terms (e.g. Net 30, late fee 1.5%)"
            multiline
            numberOfLines={2}
          />
          <Input
            control={control}
            name="notes"
            label="Notes for client"
            multiline
            numberOfLines={3}
          />
        </Card.Content>
      </Card>

      {typeof errors.items?.message === 'string' && (
        <Text style={[styles.formError, { color: theme.colors.error }]}>
          {errors.items.message}
        </Text>
      )}

      <Button
        label={submitLabel}
        icon="check"
        onPress={handleSubmit(onSubmit)}
        loading={loading}
        disabled={!isValid || (!isNew && !isDirty)}
        style={styles.submitButton}
      />
    </>
  );
}

function SectionTitle({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text
      variant="labelMedium"
      style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}
    >
      {children.toUpperCase()}
    </Text>
  );
}

function DiscountAndTaxSection({ control }: { control: any }) {
  const discountType = useWatch({ control, name: 'discountType' }) ?? 'none';
  return (
    <View style={{ gap: 8 }}>
      <Text variant="labelSmall" style={styles.miniLabel}>DISCOUNT</Text>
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
      {discountType !== 'none' && (
        <Input
          control={control}
          name="discountValue"
          label={discountType === 'percentage' ? 'Discount (%)' : 'Discount amount'}
          keyboardType="decimal-pad"
        />
      )}

      <Text variant="labelSmall" style={[styles.miniLabel, { marginTop: 8 }]}>TAX</Text>
      <Input
        control={control}
        name="taxRate"
        label="Tax rate (%) — leave blank for none"
        keyboardType="decimal-pad"
      />
    </View>
  );
}

function TotalsPreview({ control, currency }: { control: any; currency: string }) {
  const items = useWatch({ control, name: 'items' }) ?? [];
  const discountType = useWatch({ control, name: 'discountType' }) ?? 'none';
  const discountValue = parseFloat(useWatch({ control, name: 'discountValue' }) || '0') || 0;
  const taxRate = parseFloat(useWatch({ control, name: 'taxRate' }) || '0') || 0;

  const subtotal = items.reduce((sum: number, it: any) => {
    const q = parseFloat(it?.quantity ?? '0');
    const p = parseFloat(it?.price ?? '0');
    return sum + (Number.isFinite(q) && Number.isFinite(p) ? q * p : 0);
  }, 0);

  let discountAmount = 0;
  if (discountType === 'percentage') discountAmount = (subtotal * discountValue) / 100;
  else if (discountType === 'fixed') discountAmount = Math.min(discountValue, subtotal);

  const taxableBase = subtotal - discountAmount;
  const taxAmount = (taxableBase * taxRate) / 100;
  const total = taxableBase + taxAmount;

  return (
    <Card mode="contained" style={styles.totalsCard}>
      <Card.Content style={styles.totalsContent}>
        <Row label="Subtotal" value={formatMoney(subtotal, currency)} />
        {discountType !== 'none' && discountAmount > 0 && (
          <Row label="Discount" value={`- ${formatMoney(discountAmount, currency)}`} />
        )}
        {taxRate > 0 && (
          <Row label={`Tax (${taxRate}%)`} value={formatMoney(taxAmount, currency)} />
        )}
        <Divider style={styles.totalsDivider} />
        <Row label="Total" value={formatMoney(total, currency)} bold />
      </Card.Content>
    </Card>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.totalRow}>
      <Text variant={bold ? 'titleMedium' : 'bodyMedium'} style={bold ? styles.bold : styles.dim}>
        {label}
      </Text>
      <Text variant={bold ? 'titleMedium' : 'bodyMedium'} style={bold ? styles.bold : undefined}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { letterSpacing: 0.6, fontWeight: '600', marginTop: 8, marginBottom: -4 },
  section: { borderRadius: 16 },
  sectionContent: { gap: 8, paddingVertical: 12 },
  caption: { opacity: 0.6, marginTop: -8, marginBottom: 4 },
  miniLabel: { opacity: 0.6, letterSpacing: 0.5, fontWeight: '600' },
  formError: { textAlign: 'center', marginTop: 4 },
  totalsCard: { borderRadius: 16, marginTop: 4 },
  totalsContent: { gap: 4, paddingVertical: 12 },
  totalsDivider: { marginVertical: 6 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  bold: { fontWeight: '700' },
  dim: { opacity: 0.7 },
  submitButton: { marginTop: 12 },
});
