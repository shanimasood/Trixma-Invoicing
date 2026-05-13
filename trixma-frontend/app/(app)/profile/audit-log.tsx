import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Card, Chip, Divider, SegmentedButtons, Text } from 'react-native-paper';
import { Stack } from 'expo-router';

import { Screen } from '../../../src/components/ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ui/StateViews';
import { useAuditList } from '../../../src/hooks/useAudit';
import { extractErrorMessage } from '../../../src/api/client';
import { formatDate } from '../../../src/utils/format';
import type { AuditEntry } from '../../../src/api/audit.api';

type Filter = 'all' | 'client' | 'product';

export default function AuditLogScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const log = useAuditList(filter === 'all' ? { limit: 200 } : { entity: filter, limit: 200 });

  return (
    <>
      <Stack.Screen options={{ title: 'Audit log' }} />
      <Screen
        scroll
        refreshControl={<RefreshControl refreshing={log.isRefetching} onRefresh={() => log.refetch()} />}
      >
        <SegmentedButtons
          value={filter}
          onValueChange={(v) => setFilter(v as Filter)}
          buttons={[
            { value: 'all', label: 'All' },
            { value: 'client', label: 'Clients' },
            { value: 'product', label: 'Products' },
          ]}
        />

        {log.isLoading ? (
          <LoadingState />
        ) : log.isError ? (
          <ErrorState message={extractErrorMessage(log.error)} onRetry={() => log.refetch()} />
        ) : log.data && log.data.length === 0 ? (
          <EmptyState icon="history" title="No entries yet" body="Edits to clients, products, etc. show up here." />
        ) : (
          <Card mode="outlined">
            <Card.Content style={{ paddingVertical: 4 }}>
              {log.data?.map((entry, idx) => (
                <View key={entry.id}>
                  <EntryRow entry={entry} />
                  {idx < (log.data?.length ?? 0) - 1 && <Divider />}
                </View>
              ))}
            </Card.Content>
          </Card>
        )}
      </Screen>
    </>
  );
}

function EntryRow({ entry }: { entry: AuditEntry }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowMain}>
        <View style={styles.titleRow}>
          <Chip compact mode="flat" textStyle={styles.chipText}>{entry.entity}</Chip>
          <Text variant="bodyMedium" style={styles.action}>{entry.action}</Text>
        </View>
        <Text variant="bodySmall" style={styles.dim}>
          {describePayload(entry)}
        </Text>
      </View>
      <Text variant="bodySmall" style={styles.dim}>{formatDate(entry.createdAt)}</Text>
    </View>
  );
}

function describePayload(entry: AuditEntry): string {
  const p = entry.payload || {};
  if (typeof p.name === 'string') return p.name;
  if (Array.isArray(p.changedFields)) return `Changed: ${(p.changedFields as string[]).join(', ')}`;
  if (typeof p.delta === 'number') return `Delta ${p.delta} → ${p.newStock ?? '?'}`;
  return entry.entityId ?? '';
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 8, gap: 12 },
  rowMain: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { fontSize: 11 },
  action: { fontWeight: '600' },
  dim: { opacity: 0.7 },
});
