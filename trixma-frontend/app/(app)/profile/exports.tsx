import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { Stack } from 'expo-router';

import { Screen } from '../../../src/components/ui/Screen';
import { Button } from '../../../src/components/ui/Button';
import { DateField } from '../../../src/components/DateField';
import { extractErrorMessage } from '../../../src/api/client';
import { showError, showSnackbar } from '../../../src/store/snackbar.store';
import { downloadAndShareCsv, type ExportName } from '../../../src/utils/exports';

interface ExportButton {
  name: ExportName;
  label: string;
  description: string;
  icon: string;
}

const BUTTONS: ExportButton[] = [
  {
    name: 'invoices',
    label: 'Invoices summary',
    description: 'One row per invoice with totals + balance.',
    icon: 'file-document-outline',
  },
  {
    name: 'invoice-items',
    label: 'Invoice line items',
    description: 'One row per line for revenue-by-item analysis.',
    icon: 'format-list-bulleted',
  },
  {
    name: 'payments',
    label: 'Payments received',
    description: 'Cash basis — one row per recorded payment.',
    icon: 'cash-multiple',
  },
  {
    name: 'expenses',
    label: 'Expenses',
    description: 'All logged expenses (billable + personal).',
    icon: 'receipt-text-outline',
  },
  {
    name: 'time-entries',
    label: 'Time entries',
    description: 'Hours logged across clients and projects.',
    icon: 'clock-outline',
  },
];

export default function ExportsScreen() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState<ExportName | null>(null);

  const fromValid = from === '' || /^\d{4}-\d{2}-\d{2}$/.test(from);
  const toValid = to === '' || /^\d{4}-\d{2}-\d{2}$/.test(to);

  const handle = async (name: ExportName) => {
    if (!fromValid || !toValid) {
      showError('Use YYYY-MM-DD or leave blank for "all time".');
      return;
    }
    setBusy(name);
    try {
      await downloadAndShareCsv(name, {
        from: from || undefined,
        to: to || undefined,
      });
    } catch (err) {
      showError(extractErrorMessage(err, 'Could not export'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Data exports' }} />
      <Screen scroll>
        <Text variant="bodySmall" style={styles.intro}>
          Download CSVs of your records. Open in Excel, Google Sheets, or import
          into your accounting software. Currency is per-row — totals across
          mixed-currency invoices won't sum cleanly.
        </Text>

        <Card mode="outlined">
          <Card.Content style={styles.card}>
            <Text variant="titleSmall" style={styles.label}>DATE RANGE (optional)</Text>
            <DateField value={from} onChange={setFrom} label="From" clearable />
            <DateField value={to} onChange={setTo} label="To" clearable />
            <Text variant="bodySmall" style={{ opacity: 0.6 }}>
              Leave both blank to export everything.
            </Text>
          </Card.Content>
        </Card>

        {BUTTONS.map((b) => (
          <Card key={b.name}>
            <Card.Content style={styles.card}>
              <Text variant="titleSmall" style={{ fontWeight: '600' }}>{b.label}</Text>
              <Text variant="bodySmall" style={{ opacity: 0.7 }}>{b.description}</Text>
              <Button
                label="Download CSV"
                mode="contained"
                icon={b.icon}
                loading={busy === b.name}
                disabled={!!busy && busy !== b.name}
                onPress={() => handle(b.name)}
              />
            </Card.Content>
          </Card>
        ))}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  intro: { opacity: 0.7 },
  card: { gap: 8, paddingVertical: 4 },
  label: { letterSpacing: 0.5, opacity: 0.6 },
  row: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
});
