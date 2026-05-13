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

import { ClientPicker } from './ClientPicker';
import { DateField } from './DateField';
import { showError } from '../store/snackbar.store';

export interface TimeEntryDialogValues {
  clientId: string;
  description: string;
  hours: string;
  hourlyRate: string;
  date: string;
  notes: string;
}

const EMPTY: TimeEntryDialogValues = {
  clientId: '',
  description: '',
  hours: '1',
  hourlyRate: '',
  date: new Date().toISOString().slice(0, 10),
  notes: '',
};

interface TimeEntryDialogProps {
  visible: boolean;
  initial?: Partial<TimeEntryDialogValues>;
  // True when editing an existing entry: shows "Save" instead of "Add" and disables billed-time edits.
  isEdit?: boolean;
  loading?: boolean;
  onDismiss: () => void;
  onSubmit: (values: TimeEntryDialogValues) => void;
}

export function TimeEntryDialog({
  visible,
  initial,
  isEdit,
  loading,
  onDismiss,
  onSubmit,
}: TimeEntryDialogProps) {
  const theme = useTheme();
  const [values, setValues] = useState<TimeEntryDialogValues>(EMPTY);

  useEffect(() => {
    if (!visible) return;
    setValues({ ...EMPTY, ...initial });
  }, [visible, initial]);

  const hoursNum = parseFloat(values.hours);
  const rateNum = parseFloat(values.hourlyRate);
  const hoursValid = Number.isFinite(hoursNum) && hoursNum > 0 && /^\d+(\.\d{1,2})?$/.test(values.hours);
  const rateValid = values.hourlyRate === '' || /^\d+(\.\d{1,2})?$/.test(values.hourlyRate);
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(values.date);
  const descValid = values.description.trim().length > 0;
  const canSubmit = hoursValid && rateValid && dateValid && descValid && !loading;

  const total = hoursValid && rateValid && Number.isFinite(rateNum) ? hoursNum * (rateNum || 0) : 0;

  const handleSubmit = () => {
    if (!canSubmit) {
      showError('Description, hours and date are required.');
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
              name="clock-outline"
              size={22}
              color={theme.colors.onPrimaryContainer}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium" style={styles.title}>
              {isEdit ? 'Edit time entry' : 'New time entry'}
            </Text>
            <Text variant="bodySmall" style={[styles.dim, { color: theme.colors.onSurfaceVariant }]}>
              Track billable hours per client.
            </Text>
          </View>
        </View>

        <Dialog.ScrollArea style={{ maxHeight: 480 }}>
          <View style={{ paddingHorizontal: 4, paddingVertical: 8, gap: 4 }}>
            <ClientPicker
              selectedId={values.clientId}
              onSelect={(id) => setValues((v) => ({ ...v, clientId: id }))}
            />
            <TextInput
              mode="outlined"
              label="Description *"
              value={values.description}
              onChangeText={(t) => setValues((v) => ({ ...v, description: t }))}
              multiline
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <TextInput
                  mode="outlined"
                  label="Hours *"
                  keyboardType="decimal-pad"
                  value={values.hours}
                  onChangeText={(t) => setValues((v) => ({ ...v, hours: t }))}
                />
                <HelperText type="error" visible={!!values.hours && !hoursValid}>
                  Must be &gt; 0 (up to 2 decimals).
                </HelperText>
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  mode="outlined"
                  label="Hourly rate"
                  keyboardType="decimal-pad"
                  value={values.hourlyRate}
                  onChangeText={(t) => setValues((v) => ({ ...v, hourlyRate: t }))}
                />
                <HelperText type="error" visible={!!values.hourlyRate && !rateValid}>
                  Up to 2 decimals.
                </HelperText>
              </View>
            </View>

            {total > 0 ? (
              <View style={[styles.totalChip, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Text variant="labelSmall" style={[styles.dim, { color: theme.colors.onSurfaceVariant }]}>
                  ESTIMATED VALUE
                </Text>
                <Text variant="titleMedium" style={{ fontWeight: '700' }}>
                  {total.toFixed(2)}
                </Text>
              </View>
            ) : null}

            <DateField
              value={values.date}
              onChange={(t) => setValues((v) => ({ ...v, date: t }))}
              label="Date *"
              error={!values.date || dateValid ? undefined : 'Use YYYY-MM-DD.'}
            />
            <TextInput
              mode="outlined"
              label="Notes (optional)"
              multiline
              numberOfLines={2}
              value={values.notes}
              onChangeText={(t) => setValues((v) => ({ ...v, notes: t }))}
            />
          </View>
        </Dialog.ScrollArea>
        <Dialog.Actions>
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
  totalChip: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginVertical: 4,
  },
});
