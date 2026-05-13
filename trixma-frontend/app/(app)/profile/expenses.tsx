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
import { ExpenseDialog, type ExpenseDialogValues } from '../../../src/components/ExpenseDialog';
import { useAuth } from '../../../src/hooks/useAuth';
import {
  useBillExpenses,
  useCreateExpense,
  useDeleteExpense,
  useExpensesList,
  useUpdateExpense,
} from '../../../src/hooks/useExpenses';
import { extractErrorMessage } from '../../../src/api/client';
import { showError, showSnackbar } from '../../../src/store/snackbar.store';
import { uploadImage } from '../../../src/api/uploads.api';
import { formatDate, formatMoney } from '../../../src/utils/format';
import type { Expense } from '../../../src/api/expenses.api';

type Filter = 'all' | 'billable_unbilled' | 'billed';

const isLocalFile = (s: string) => s.startsWith('file://');

export default function ExpensesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const userCurrency = user?.currency ?? 'USD';

  const [filter, setFilter] = useState<Filter>('billable_unbilled');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [uploading, setUploading] = useState(false);

  const expenses = useExpensesList(
    filter === 'all'
      ? {}
      : filter === 'billed'
      ? { billed: true }
      : { billed: false, billable: true },
  );

  const create = useCreateExpense();
  const update = useUpdateExpense();
  const del = useDeleteExpense();
  const bill = useBillExpenses();

  const selectedSummary = useMemo(() => {
    const items = (expenses.data ?? []).filter((e) => selected.has(e.id));
    const total = items.reduce((s, e) => s + parseFloat(e.amount), 0);
    const clientIds = new Set(items.map((e) => e.clientId).filter(Boolean));
    return {
      count: items.length,
      total,
      sameClient: clientIds.size <= 1,
      allBillable: items.every((e) => e.billable),
    };
  }, [expenses.data, selected]);

  const toggle = (id: string) => {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onSubmitDialog = async (values: ExpenseDialogValues) => {
    let receiptUrl = values.receiptUrl;
    if (isLocalFile(receiptUrl)) {
      setUploading(true);
      try {
        receiptUrl = await uploadImage(receiptUrl);
      } catch (err) {
        setUploading(false);
        showError(extractErrorMessage(err, 'Receipt upload failed'));
        return;
      }
      setUploading(false);
    }

    const payload = {
      clientId: values.clientId || undefined,
      vendor: values.vendor.trim(),
      category: values.category.trim() || undefined,
      amount: parseFloat(values.amount),
      currency: values.currency || undefined,
      date: values.date,
      billable: values.billable,
      receiptUrl: receiptUrl || undefined,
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
      showError('All selected expenses must belong to the same client.');
      return;
    }
    if (!selectedSummary.allBillable) {
      showError('Only expenses marked billable can be put on an invoice.');
      return;
    }
    bill.mutate([...selected], {
      onSuccess: (invoice) => {
        setSelected(new Set());
        router.push(`/invoices/${invoice.id}`);
      },
      onError: (err) => showError(extractErrorMessage(err, 'Could not bill')),
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Expenses' }} />
      <Screen
        scroll
        refreshControl={
          <RefreshControl refreshing={expenses.isRefetching} onRefresh={() => expenses.refetch()} />
        }
      >
        <SegmentedButtons
          value={filter}
          onValueChange={(v) => {
            setFilter(v as Filter);
            setSelected(new Set());
          }}
          buttons={[
            { value: 'billable_unbilled', label: 'Billable' },
            { value: 'billed', label: 'Billed' },
            { value: 'all', label: 'All' },
          ]}
        />

        {expenses.isLoading ? (
          <LoadingState />
        ) : expenses.isError ? (
          <ErrorState
            message={extractErrorMessage(expenses.error)}
            onRetry={() => expenses.refetch()}
          />
        ) : expenses.data && expenses.data.length === 0 ? (
          <EmptyState icon="cash-multiple" title="No expenses yet" body="Tap + below to log your first one." />
        ) : (
          <Card mode="outlined">
            <Card.Content style={{ paddingVertical: 4 }}>
              {expenses.data?.map((exp, idx) => (
                <View key={exp.id}>
                  <ExpenseRow
                    expense={exp}
                    userCurrency={userCurrency}
                    selected={selected.has(exp.id)}
                    onToggle={() => toggle(exp.id)}
                    onEdit={() => {
                      setEditing(exp);
                      setDialogOpen(true);
                    }}
                    onDelete={() => {
                      Alert.alert('Delete expense?', undefined, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () =>
                            del.mutate(exp.id, {
                              onError: (err) =>
                                showError(extractErrorMessage(err, 'Could not delete')),
                            }),
                        },
                      ]);
                    }}
                  />
                  {idx < (expenses.data?.length ?? 0) - 1 && <Divider />}
                </View>
              ))}
            </Card.Content>
          </Card>
        )}

        {selected.size > 0 && (
          <Card mode="outlined" style={styles.actionBar}>
            <Card.Content>
              <Text variant="titleSmall" style={styles.bold}>
                {selectedSummary.count} expense{selectedSummary.count === 1 ? '' : 's'} ·{' '}
                {formatMoney(selectedSummary.total, userCurrency)}
              </Text>
              {!selectedSummary.sameClient && (
                <Text variant="bodySmall" style={[styles.warn, { color: theme.colors.error }]}>
                  Mixed clients — pick from one client.
                </Text>
              )}
              {!selectedSummary.allBillable && (
                <Text variant="bodySmall" style={[styles.warn, { color: theme.colors.error }]}>
                  Some selected expenses aren't marked billable.
                </Text>
              )}
              <Button
                label={`Bill ${selectedSummary.count} as draft invoice`}
                icon="receipt-text-outline"
                loading={bill.isPending}
                disabled={!selectedSummary.sameClient || !selectedSummary.allBillable}
                onPress={onBill}
              />
            </Card.Content>
          </Card>
        )}
      </Screen>

      <ExpenseDialog
        visible={dialogOpen}
        loading={uploading || create.isPending || update.isPending}
        isEdit={!!editing}
        initial={
          editing
            ? {
                clientId: editing.clientId ?? '',
                vendor: editing.vendor,
                category: editing.category ?? '',
                amount: String(parseFloat(editing.amount)),
                currency: editing.currency ?? '',
                date: editing.date.slice(0, 10),
                billable: editing.billable,
                receiptUrl: editing.receiptUrl ?? '',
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

interface ExpenseRowProps {
  expense: Expense;
  userCurrency: string;
  selected: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function ExpenseRow({ expense, userCurrency, selected, onToggle, onEdit, onDelete }: ExpenseRowProps) {
  const theme = useTheme();
  const currency = expense.currency ?? userCurrency;
  // Only billable + not-yet-billed expenses can be selected for the bill flow.
  const checkable = expense.billable && !expense.billed;
  return (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        {checkable ? (
          <Checkbox status={selected ? 'checked' : 'unchecked'} onPress={onToggle} />
        ) : (
          <View style={styles.checkboxSpacer} />
        )}
      </View>
      <View style={styles.rowMain}>
        <View style={styles.titleRow}>
          <Text variant="bodyMedium" style={styles.bold} numberOfLines={1}>
            {expense.vendor}
          </Text>
          {expense.billable && !expense.billed && (
            <Chip compact mode="flat" textStyle={{ fontSize: 10 }}>billable</Chip>
          )}
          {expense.billed && (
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
          {formatDate(expense.date)}
          {expense.category ? ` · ${expense.category}` : ''}
          {expense.client?.name ? ` · ${expense.client.name}` : ''}
        </Text>
      </View>
      <View style={styles.rightCol}>
        <Text variant="bodyMedium" style={styles.bold}>
          {formatMoney(expense.amount, currency)}
        </Text>
        {!expense.billed && (
          <View style={styles.actions}>
            <IconButton icon="pencil-outline" size={20} onPress={onEdit} />
            <IconButton icon="trash-can-outline" size={20} onPress={onDelete} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 4 },
  rowLeft: { width: 36, alignItems: 'center' },
  checkboxSpacer: { width: 36, height: 36 },
  rowMain: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  rightCol: { alignItems: 'flex-end' },
  actions: { flexDirection: 'row' },
  bold: { fontWeight: '600' },
  dim: { opacity: 0.7 },
  billedChip: { height: 20 },
  actionBar: { marginTop: 12, marginBottom: 80 },
  warn: { marginTop: 4 },
  fab: { position: 'absolute', right: 16, bottom: 16 },
});
