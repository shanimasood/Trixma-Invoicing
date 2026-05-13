import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button as PaperButton,
  Dialog,
  HelperText,
  Portal,
  Text,
  TextInput,
  useTheme,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { DateField } from './DateField';
import { showError } from '../store/snackbar.store';

interface RecordPaymentDialogProps {
  visible: boolean;
  onDismiss: () => void;
  // Pre-filled with the current outstanding balance for the invoice.
  defaultAmount: number;
  loading?: boolean;
  onSubmit: (input: { amount: number; paidAt: string; method?: string; notes?: string }) => void;
}

export function RecordPaymentDialog({
  visible,
  onDismiss,
  defaultAmount,
  loading,
  onSubmit,
}: RecordPaymentDialogProps) {
  const theme = useTheme();
  const [amount, setAmount] = useState('');
  const [paidAt, setPaidAt] = useState('');
  const [method, setMethod] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!visible) return;
    setAmount(defaultAmount > 0 ? String(defaultAmount.toFixed(2)) : '');
    setPaidAt(new Date().toISOString().slice(0, 10));
    setMethod('');
    setNotes('');
  }, [visible, defaultAmount]);

  const amountNum = parseFloat(amount);
  const amountValid = Number.isFinite(amountNum) && amountNum > 0 && /^\d+(\.\d{1,2})?$/.test(amount);
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(paidAt);
  const canSubmit = amountValid && dateValid && !loading;

  const handleSubmit = () => {
    if (!canSubmit) {
      showError('Amount must be > 0 and date must be YYYY-MM-DD.');
      return;
    }
    onSubmit({
      amount: amountNum,
      paidAt,
      method: method.trim() === '' ? undefined : method.trim(),
      notes: notes.trim() === '' ? undefined : notes.trim(),
    });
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
              name="cash-plus"
              size={22}
              color={theme.colors.onPrimaryContainer}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium" style={styles.title}>Record payment</Text>
            <Text variant="bodySmall" style={[styles.dim, { color: theme.colors.onSurfaceVariant }]}>
              The balance updates as soon as you save.
            </Text>
          </View>
        </View>

        <Dialog.Content style={{ paddingTop: 4 }}>
          <View style={{ gap: 4 }}>
            <TextInput
              mode="outlined"
              label="Amount"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
            />
            <HelperText type="error" visible={!!amount && !amountValid}>
              Amount must be greater than 0 (up to 2 decimals).
            </HelperText>

            <DateField
              value={paidAt}
              onChange={setPaidAt}
              label="Paid on"
              error={!paidAt || dateValid ? undefined : 'Use YYYY-MM-DD.'}
            />

            <TextInput
              mode="outlined"
              label="Method (optional, e.g. cash / bank transfer)"
              value={method}
              onChangeText={setMethod}
            />
            <TextInput
              mode="outlined"
              label="Notes (optional)"
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={2}
            />
          </View>
        </Dialog.Content>
        <Dialog.Actions>
          <PaperButton onPress={onDismiss}>Cancel</PaperButton>
          <PaperButton
            mode="contained"
            icon="check"
            loading={loading}
            disabled={!canSubmit}
            onPress={handleSubmit}
          >
            Record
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
    paddingBottom: 8,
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
});
