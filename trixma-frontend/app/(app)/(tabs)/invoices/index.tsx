import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import {
  Button as PaperButton,
  Chip,
  Dialog,
  Divider,
  FAB,
  IconButton,
  Portal,
  Searchbar,
  SegmentedButtons,
  TextInput,
  useTheme,
} from 'react-native-paper';
import { Stack, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { InvoiceListItem } from '../../../../src/components/InvoiceListItem';
import { DateField } from '../../../../src/components/DateField';
import { EmptyState, ErrorState } from '../../../../src/components/ui/StateViews';
import { SkeletonRow } from '../../../../src/components/Skeleton';
import { useAuth } from '../../../../src/hooks/useAuth';
import { useInvoicesList } from '../../../../src/hooks/useInvoices';
import { extractErrorMessage } from '../../../../src/api/client';
import type { DocumentType, InvoiceStatus } from '../../../../src/api/invoices.api';
import { DrawerToggleButton } from '../../../../src/components/DrawerToggleButton';

type StatusFilter = 'all' | InvoiceStatus;

interface ExtraFilters {
  fromDate: string;
  toDate: string;
  minAmount: string;
  maxAmount: string;
}

const EMPTY_EXTRA: ExtraFilters = { fromDate: '', toDate: '', minAmount: '', maxAmount: '' };

const TYPE_LABEL: Record<DocumentType, { plural: string; singular: string; emptyHint: string }> = {
  invoice: { plural: 'Invoices', singular: 'invoice', emptyHint: 'invoice' },
  estimate: { plural: 'Estimates', singular: 'estimate', emptyHint: 'estimate' },
  credit_note: { plural: 'Credit notes', singular: 'credit note', emptyHint: 'credit note' },
};

export default function InvoicesListScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const currency = user?.currency ?? 'USD';

  const [docType, setDocType] = useState<DocumentType>('invoice');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [extra, setExtra] = useState<ExtraFilters>(EMPTY_EXTRA);
  const [filterDialogOpen, setFilterDialogOpen] = useState(false);

  // Debounce search by 300ms so we don't fire a request on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const queryFilters = useMemo(() => {
    const f: Record<string, unknown> = {
      documentType: docType,
      ...(status !== 'all' ? { status } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
    };
    if (/^\d{4}-\d{2}-\d{2}$/.test(extra.fromDate)) f.fromDate = extra.fromDate;
    if (/^\d{4}-\d{2}-\d{2}$/.test(extra.toDate)) f.toDate = extra.toDate;
    const min = parseFloat(extra.minAmount);
    if (Number.isFinite(min)) f.minAmount = min;
    const max = parseFloat(extra.maxAmount);
    if (Number.isFinite(max)) f.maxAmount = max;
    return f;
  }, [docType, status, debouncedSearch, extra]);

  const invoices = useInvoicesList(queryFilters as any);
  const labels = TYPE_LABEL[docType];

  const activeExtraChips: Array<{ key: string; label: string; clear: () => void }> = [];
  if (extra.fromDate) {
    activeExtraChips.push({
      key: 'from',
      label: `From ${extra.fromDate}`,
      clear: () => setExtra((e) => ({ ...e, fromDate: '' })),
    });
  }
  if (extra.toDate) {
    activeExtraChips.push({
      key: 'to',
      label: `To ${extra.toDate}`,
      clear: () => setExtra((e) => ({ ...e, toDate: '' })),
    });
  }
  if (extra.minAmount) {
    activeExtraChips.push({
      key: 'min',
      label: `≥ ${extra.minAmount}`,
      clear: () => setExtra((e) => ({ ...e, minAmount: '' })),
    });
  }
  if (extra.maxAmount) {
    activeExtraChips.push({
      key: 'max',
      label: `≤ ${extra.maxAmount}`,
      clear: () => setExtra((e) => ({ ...e, maxAmount: '' })),
    });
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: labels.plural,
          headerLeft: () => <DrawerToggleButton />,
          headerShadowVisible: false,
        }}
      />
      <Screen
        scroll
        refreshControl={
          <RefreshControl refreshing={invoices.isRefetching} onRefresh={() => invoices.refetch()} />
        }
      >
        <SegmentedButtons
          value={docType}
          onValueChange={(v) => {
            setDocType(v as DocumentType);
            setStatus('all'); // reset status when switching tabs
          }}
          buttons={[
            { value: 'invoice', label: 'Invoices' },
            { value: 'estimate', label: 'Estimates' },
            { value: 'credit_note', label: 'Credit' },
          ]}
        />

        <View style={styles.searchRow}>
          <Searchbar
            value={search}
            onChangeText={setSearch}
            placeholder="Search number, client, notes…"
            style={styles.searchbar}
          />
          <IconButton
            icon="filter-variant"
            mode="contained-tonal"
            onPress={() => setFilterDialogOpen(true)}
          />
        </View>

        <View style={styles.filters}>
          {(['all', 'draft', 'sent', 'overdue', 'paid'] as const).map((f) => (
            <Chip
              key={f}
              selected={status === f}
              onPress={() => setStatus(f)}
              showSelectedCheck={false}
            >
              {f[0].toUpperCase() + f.slice(1)}
            </Chip>
          ))}
        </View>

        {activeExtraChips.length > 0 && (
          <View style={styles.filters}>
            {activeExtraChips.map((c) => (
              <Chip key={c.key} onClose={c.clear}>
                {c.label}
              </Chip>
            ))}
          </View>
        )}

        {invoices.isLoading ? (
          <View>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : invoices.isError ? (
          <ErrorState
            message={extractErrorMessage(invoices.error)}
            onRetry={() => invoices.refetch()}
          />
        ) : invoices.data && invoices.data.length === 0 ? (
          <EmptyState
            icon="file-document-outline"
            title={
              debouncedSearch || activeExtraChips.length > 0
                ? 'No results match your filters'
                : status === 'all'
                ? `No ${labels.emptyHint}s yet`
                : `No ${status} ${labels.emptyHint}s`
            }
            body={
              debouncedSearch || activeExtraChips.length > 0
                ? undefined
                : status === 'all'
                ? `Tap + below to create your first ${labels.singular}.`
                : undefined
            }
          />
        ) : (
          <View>
            {invoices.data?.map((inv, idx) => (
              <View key={inv.id}>
                <InvoiceListItem
                  invoice={inv}
                  currency={inv.currency ?? currency}
                  onPress={() => router.push(`/invoices/${inv.id}`)}
                />
                {idx < (invoices.data?.length ?? 0) - 1 && <Divider />}
              </View>
            ))}
          </View>
        )}
      </Screen>

      <FilterDialog
        visible={filterDialogOpen}
        initial={extra}
        onDismiss={() => setFilterDialogOpen(false)}
        onApply={(next) => {
          setExtra(next);
          setFilterDialogOpen(false);
        }}
        onClear={() => {
          setExtra(EMPTY_EXTRA);
          setFilterDialogOpen(false);
        }}
      />

      <FAB
        icon="plus"
        label={`New ${labels.singular}`}
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        onPress={() => router.push(`/invoices/new?type=${docType}`)}
      />
    </>
  );
}

interface FilterDialogProps {
  visible: boolean;
  initial: ExtraFilters;
  onDismiss: () => void;
  onApply: (next: ExtraFilters) => void;
  onClear: () => void;
}

function FilterDialog({ visible, initial, onDismiss, onApply, onClear }: FilterDialogProps) {
  const [draft, setDraft] = useState(initial);
  // Reset the local draft when the dialog opens so it reflects the latest external state.
  useEffect(() => { if (visible) setDraft(initial); }, [visible, initial]);

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>Filters</Dialog.Title>
        <Dialog.Content>
          <View style={{ gap: 8 }}>
            <DateField
              value={draft.fromDate}
              onChange={(v) => setDraft((d) => ({ ...d, fromDate: v }))}
              label="From date"
              clearable
            />
            <DateField
              value={draft.toDate}
              onChange={(v) => setDraft((d) => ({ ...d, toDate: v }))}
              label="To date"
              clearable
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <TextInput
                  mode="outlined"
                  label="Min amount"
                  keyboardType="decimal-pad"
                  value={draft.minAmount}
                  onChangeText={(v) => setDraft((d) => ({ ...d, minAmount: v }))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  mode="outlined"
                  label="Max amount"
                  keyboardType="decimal-pad"
                  value={draft.maxAmount}
                  onChangeText={(v) => setDraft((d) => ({ ...d, maxAmount: v }))}
                />
              </View>
            </View>
          </View>
        </Dialog.Content>
        <Dialog.Actions>
          <PaperButton onPress={onClear}>Clear</PaperButton>
          <PaperButton onPress={onDismiss}>Cancel</PaperButton>
          <PaperButton mode="contained" onPress={() => onApply(draft)}>Apply</PaperButton>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  searchbar: { flex: 1, elevation: 0 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  fab: { position: 'absolute', right: 16, bottom: 16, borderRadius: 16 },
});
