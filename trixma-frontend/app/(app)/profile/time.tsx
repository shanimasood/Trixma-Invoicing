import { useMemo, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';
import {
  Card,
  Checkbox,
  Chip,
  Divider,
  FAB,
  IconButton,
  SegmentedButtons,
  Text,
  useTheme,
} from 'react-native-paper';
import { Stack, useRouter } from 'expo-router';

import { Screen } from '../../../src/components/ui/Screen';
import { Button } from '../../../src/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ui/StateViews';
import { TimeEntryDialog, type TimeEntryDialogValues } from '../../../src/components/TimeEntryDialog';
import { useAuth } from '../../../src/hooks/useAuth';
import {
  useBillTimeEntries,
  useCreateTimeEntry,
  useDeleteTimeEntry,
  useTimeEntriesList,
  useUpdateTimeEntry,
} from '../../../src/hooks/useTimeEntries';
import { extractErrorMessage } from '../../../src/api/client';
import { showError, showSnackbar } from '../../../src/store/snackbar.store';
import { formatDate, formatMoney } from '../../../src/utils/format';
import type { TimeEntry } from '../../../src/api/time-entries.api';

type Filter = 'all' | 'unbilled' | 'billed';

export default function TimeTrackingScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const currency = user?.currency ?? 'USD';

  const [filter, setFilter] = useState<Filter>('unbilled');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TimeEntry | null>(null);

  const entries = useTimeEntriesList(
    filter === 'all' ? {} : { billed: filter === 'billed' },
  );

  const create = useCreateTimeEntry();
  const update = useUpdateTimeEntry();
  const del = useDeleteTimeEntry();
  const bill = useBillTimeEntries();

  // Track total selected hours + amount for the action bar.
  const selectedSummary = useMemo(() => {
    const items = (entries.data ?? []).filter((e) => selected.has(e.id));
    const hours = items.reduce((s, e) => s + parseFloat(e.hours), 0);
    const amount = items.reduce(
      (s, e) => s + parseFloat(e.hours) * parseFloat(e.hourlyRate),
      0,
    );
    const clientIds = new Set(items.map((e) => e.clientId).filter(Boolean));
    return {
      count: items.length,
      hours,
      amount,
      sameClient: clientIds.size <= 1,
    };
  }, [entries.data, selected]);

  const toggle = (id: string) => {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onSubmitDialog = (values: TimeEntryDialogValues) => {
    const payload = {
      clientId: values.clientId || undefined,
      description: values.description.trim(),
      hours: parseFloat(values.hours),
      hourlyRate: values.hourlyRate ? parseFloat(values.hourlyRate) : undefined,
      date: values.date,
      notes: values.notes.trim() || undefined,
    };
    const handler = editing
      ? () =>
          update.mutate(
            { id: editing.id, input: payload },
            {
              onSuccess: () => {
                setDialogOpen(false);
                setEditing(null);
              },
              onError: (err) => showError(extractErrorMessage(err, 'Could not save')),
            },
          )
      : () =>
          create.mutate(payload, {
            onSuccess: () => setDialogOpen(false),
            onError: (err) => showError(extractErrorMessage(err, 'Could not create')),
          });
    handler();
  };

  const onBill = () => {
    if (!selectedSummary.sameClient) {
      showError('All selected entries must belong to the same client. Edit entries with no/wrong client first.');
      return;
    }
    const ids = [...selected];
    bill.mutate(ids, {
      onSuccess: (invoice) => {
        setSelected(new Set());
        router.push(`/invoices/${invoice.id}`);
      },
      onError: (err) => showError(extractErrorMessage(err, 'Could not bill')),
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Time tracking' }} />
      <Screen
        scroll
        refreshControl={
          <RefreshControl refreshing={entries.isRefetching} onRefresh={() => entries.refetch()} />
        }
      >
        <SegmentedButtons
          value={filter}
          onValueChange={(v) => {
            setFilter(v as Filter);
            setSelected(new Set());
          }}
          buttons={[
            { value: 'unbilled', label: 'Unbilled' },
            { value: 'billed', label: 'Billed' },
            { value: 'all', label: 'All' },
          ]}
        />

        {entries.isLoading ? (
          <LoadingState />
        ) : entries.isError ? (
          <ErrorState
            message={extractErrorMessage(entries.error)}
            onRetry={() => entries.refetch()}
          />
        ) : entries.data && entries.data.length === 0 ? (
          <EmptyState
            icon="clock-outline"
            title={filter === 'unbilled' ? 'No unbilled time' : 'No entries'}
            body="Tap + below to log your first hour."
          />
        ) : (
          <Card mode="outlined">
            <Card.Content style={{ paddingVertical: 4 }}>
              {entries.data?.map((entry, idx) => (
                <View key={entry.id}>
                  <EntryRow
                    entry={entry}
                    currency={currency}
                    selected={selected.has(entry.id)}
                    onToggle={() => toggle(entry.id)}
                    onEdit={() => {
                      setEditing(entry);
                      setDialogOpen(true);
                    }}
                    onDelete={() => {
                      Alert.alert('Delete entry?', undefined, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () =>
                            del.mutate(entry.id, {
                              onError: (err) =>
                                showError(extractErrorMessage(err, 'Could not delete')),
                            }),
                        },
                      ]);
                    }}
                  />
                  {idx < (entries.data?.length ?? 0) - 1 && <Divider />}
                </View>
              ))}
            </Card.Content>
          </Card>
        )}

        {selected.size > 0 && (
          <Card mode="outlined" style={styles.actionBar}>
            <Card.Content>
              <Text variant="titleSmall" style={styles.bold}>
                {selectedSummary.count} entries · {selectedSummary.hours.toFixed(2)} h ·{' '}
                {formatMoney(selectedSummary.amount, currency)}
              </Text>
              {!selectedSummary.sameClient && (
                <Text variant="bodySmall" style={{ color: theme.colors.error, marginTop: 4 }}>
                  Selected entries are for different clients — pick from one client.
                </Text>
              )}
              <Button
                label={`Bill ${selectedSummary.count} entr${selectedSummary.count === 1 ? 'y' : 'ies'} as draft invoice`}
                icon="receipt-text-outline"
                loading={bill.isPending}
                disabled={!selectedSummary.sameClient}
                onPress={onBill}
              />
            </Card.Content>
          </Card>
        )}
      </Screen>

      <TimeEntryDialog
        visible={dialogOpen}
        loading={create.isPending || update.isPending}
        isEdit={!!editing}
        initial={
          editing
            ? {
                clientId: editing.clientId ?? '',
                description: editing.description,
                hours: String(parseFloat(editing.hours)),
                hourlyRate: String(parseFloat(editing.hourlyRate)),
                date: editing.date.slice(0, 10),
                notes: editing.notes ?? '',
              }
            : undefined
        }
        onDismiss={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSubmit={onSubmitDialog}
      />

      <FAB
        icon="plus"
        style={styles.fab}
        onPress={() => {
          setEditing(null);
          setDialogOpen(true);
        }}
      />
    </>
  );
}

interface EntryRowProps {
  entry: TimeEntry;
  currency: string;
  selected: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function EntryRow({ entry, currency, selected, onToggle, onEdit, onDelete }: EntryRowProps) {
  const theme = useTheme();
  const hours = parseFloat(entry.hours);
  const rate = parseFloat(entry.hourlyRate);
  const total = hours * rate;
  return (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        {!entry.billed ? (
          <Checkbox
            status={selected ? 'checked' : 'unchecked'}
            onPress={onToggle}
          />
        ) : (
          <View style={styles.checkboxSpacer} />
        )}
      </View>
      <View style={styles.rowMain}>
        <Text variant="bodyMedium" style={styles.desc} numberOfLines={2}>
          {entry.description}
        </Text>
        <View style={styles.metaRow}>
          <Text variant="bodySmall" style={styles.dim}>
            {formatDate(entry.date)} · {entry.client?.name ?? 'No client'}
          </Text>
          {entry.billed && (
            <Chip
              compact
              mode="flat"
              style={[styles.billedChip, { backgroundColor: theme.colors.surfaceVariant }]}
              textStyle={{ fontSize: 10 }}
            >
              billed
            </Chip>
          )}
        </View>
        <Text variant="bodySmall" style={styles.dim}>
          {hours.toFixed(2)} h × {formatMoney(rate, currency)} = {formatMoney(total, currency)}
        </Text>
      </View>
      <View style={styles.actions}>
        {!entry.billed && (
          <>
            <IconButton icon="pencil-outline" size={20} onPress={onEdit} />
            <IconButton icon="trash-can-outline" size={20} onPress={onDelete} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  rowLeft: { width: 36, alignItems: 'center' },
  checkboxSpacer: { width: 36, height: 36 },
  rowMain: { flex: 1, gap: 2 },
  desc: { fontWeight: '500' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dim: { opacity: 0.7 },
  billedChip: { height: 20 },
  actions: { flexDirection: 'row' },
  bold: { fontWeight: '700' },
  actionBar: { marginTop: 12, marginBottom: 80 },
  fab: { position: 'absolute', right: 16, bottom: 16 },
});
