import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Button as PaperButton,
  Dialog,
  HelperText,
  Portal,
  Switch,
  Text,
  TextInput,
  useTheme,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { ClientPicker } from './ClientPicker';
import { AvatarPicker } from './AvatarPicker';
import { DateField } from './DateField';
import { showError } from '../store/snackbar.store';

export interface ExpenseDialogValues {
  clientId: string;
  vendor: string;
  category: string;
  amount: string;
  currency: string;
  date: string;
  billable: boolean;
  receiptUrl: string;
  notes: string;
}

const EMPTY: ExpenseDialogValues = {
  clientId: '',
  vendor: '',
  category: '',
  amount: '',
  currency: '',
  date: new Date().toISOString().slice(0, 10),
  billable: false,
  receiptUrl: '',
  notes: '',
};

interface ExpenseDialogProps {
  visible: boolean;
  initial?: Partial<ExpenseDialogValues>;
  isEdit?: boolean;
  loading?: boolean;
  onDismiss: () => void;
  onSubmit: (values: ExpenseDialogValues) => void;
}

export function ExpenseDialog({
  visible,
  initial,
  isEdit,
  loading,
  onDismiss,
  onSubmit,
}: ExpenseDialogProps) {
  const theme = useTheme();
  const [values, setValues] = useState<ExpenseDialogValues>(EMPTY);

  useEffect(() => {
    if (!visible) return;
    setValues({ ...EMPTY, ...initial });
  }, [visible, initial]);

  const amountNum = parseFloat(values.amount);
  const amountValid = Number.isFinite(amountNum) && amountNum >= 0 && /^\d+(\.\d{1,2})?$/.test(values.amount);
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(values.date);
  const vendorValid = values.vendor.trim().length > 0;
  const currencyValid = values.currency === '' || /^[A-Z]{3}$/.test(values.currency);
  const clientValid = !values.billable || values.clientId.length > 0;
  const canSubmit =
    amountValid && dateValid && vendorValid && currencyValid && clientValid && !loading;

  const handleSubmit = () => {
    if (!canSubmit) {
      showError('Vendor, amount, and date are required. Billable expenses also need a client.');
      return;
    }
    onSubmit(values);
  };

  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onDismiss}
        style={[styles.dialog, { backgroundColor: theme.colors.background }]}
      >
        <View style={styles.header}>
          <View style={[styles.iconBubble, { backgroundColor: theme.colors.primaryContainer }]}>
            <MaterialCommunityIcons
              name="cash-multiple"
              size={22}
              color={theme.colors.onPrimaryContainer}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium" style={styles.title}>
              {isEdit ? 'Edit expense' : 'New expense'}
            </Text>
            <Text variant="bodySmall" style={[styles.dim, { color: theme.colors.onSurfaceVariant }]}>
              Snap a receipt or enter manually.
            </Text>
          </View>
        </View>

        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            <AvatarPicker
              value={values.receiptUrl}
              onChange={(uri) => setValues((v) => ({ ...v, receiptUrl: uri }))}
              label="RECEIPT (optional)"
              size={84}
            />

            <TextInput
              mode="outlined"
              label="Vendor *"
              value={values.vendor}
              onChangeText={(t) => setValues((v) => ({ ...v, vendor: t }))}
            />
            <TextInput
              mode="outlined"
              label="Category (e.g. travel, software)"
              value={values.category}
              onChangeText={(t) => setValues((v) => ({ ...v, category: t }))}
            />

            <View style={styles.amountRow}>
              <View style={{ flex: 2 }}>
                <TextInput
                  mode="outlined"
                  label="Amount *"
                  keyboardType="decimal-pad"
                  value={values.amount}
                  onChangeText={(t) => setValues((v) => ({ ...v, amount: t }))}
                />
                <HelperText type="error" visible={!!values.amount && !amountValid}>
                  Number with up to 2 decimals.
                </HelperText>
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  mode="outlined"
                  label="Cur"
                  autoCapitalize="characters"
                  maxLength={3}
                  value={values.currency}
                  onChangeText={(t) => setValues((v) => ({ ...v, currency: t.toUpperCase() }))}
                />
                <HelperText type="error" visible={!!values.currency && !currencyValid}>
                  3 letters
                </HelperText>
              </View>
            </View>

            <DateField
              value={values.date}
              onChange={(t) => setValues((v) => ({ ...v, date: t }))}
              label="Date *"
              error={!values.date || dateValid ? undefined : 'Use YYYY-MM-DD.'}
            />

            <View style={[styles.switchRow, { backgroundColor: theme.colors.surfaceVariant }]}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyMedium" style={{ fontWeight: '600' }}>Billable to client</Text>
                <Text variant="bodySmall" style={[styles.dim, { color: theme.colors.onSurfaceVariant }]}>
                  Lets you bill this back via an invoice.
                </Text>
              </View>
              <Switch
                value={values.billable}
                onValueChange={(b) => setValues((v) => ({ ...v, billable: b }))}
              />
            </View>

            {values.billable && (
              <ClientPicker
                selectedId={values.clientId}
                onSelect={(id) => setValues((v) => ({ ...v, clientId: id }))}
                error={!clientValid ? 'Pick a client to bill this expense.' : undefined}
              />
            )}

            <TextInput
              mode="outlined"
              label="Notes (optional)"
              multiline
              numberOfLines={2}
              value={values.notes}
              onChangeText={(t) => setValues((v) => ({ ...v, notes: t }))}
            />
          </ScrollView>
        </Dialog.ScrollArea>

        <Dialog.Actions style={styles.actions}>
          <PaperButton onPress={onDismiss}>Cancel</PaperButton>
          <PaperButton
            mode="contained"
            icon={isEdit ? 'check' : 'plus'}
            loading={loading}
            disabled={!canSubmit}
            onPress={handleSubmit}
          >
            {isEdit ? 'Save' : 'Add'}
          </PaperButton>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: { borderRadius: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 4,
  },
  iconBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontWeight: '700' },
  dim: { opacity: 0.7 },
  scrollArea: {
    maxHeight: 460,
    paddingHorizontal: 0,
  },
  scroll: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 12,
  },
  amountRow: { flexDirection: 'row', gap: 12 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 4,
  },
  actions: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
});
