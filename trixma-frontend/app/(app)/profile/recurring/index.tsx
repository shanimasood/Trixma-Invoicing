import { RefreshControl, StyleSheet, View } from 'react-native';
import { Card, Divider, FAB, List, Text } from 'react-native-paper';
import { Stack, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '../../../../src/components/ui/StateViews';
import { useRecurringList } from '../../../../src/hooks/useRecurring';
import { useAuth } from '../../../../src/hooks/useAuth';
import { extractErrorMessage } from '../../../../src/api/client';
import { formatDate, formatMoney } from '../../../../src/utils/format';
import type { RecurringInvoice } from '../../../../src/api/recurring.api';

export default function RecurringListScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const currency = user?.currency ?? 'USD';
  const recurring = useRecurringList();

  return (
    <>
      <Stack.Screen options={{ title: 'Recurring invoices' }} />
      <Screen
        scroll
        refreshControl={
          <RefreshControl refreshing={recurring.isRefetching} onRefresh={() => recurring.refetch()} />
        }
      >
        {recurring.isLoading ? (
          <LoadingState />
        ) : recurring.isError ? (
          <ErrorState
            message={extractErrorMessage(recurring.error)}
            onRetry={() => recurring.refetch()}
          />
        ) : recurring.data && recurring.data.length === 0 ? (
          <EmptyState
            icon="autorenew"
            title="No recurring invoices yet"
            body="Tap + below to set up an invoice that auto-generates on a schedule."
          />
        ) : (
          <View>
            {recurring.data?.map((r, idx) => (
              <View key={r.id}>
                <Row item={r} currency={currency} onPress={() => router.push(`/profile/recurring/${r.id}`)} />
                {idx < (recurring.data?.length ?? 0) - 1 && <Divider />}
              </View>
            ))}
          </View>
        )}
      </Screen>
      <FAB
        icon="plus"
        style={styles.fab}
        onPress={() => router.push('/profile/recurring/new')}
      />
    </>
  );
}

function Row({
  item,
  currency,
  onPress,
}: {
  item: RecurringInvoice;
  currency: string;
  onPress: () => void;
}) {
  const total = item.items.reduce((sum, it) => sum + it.quantity * it.price, 0);
  return (
    <List.Item
      onPress={onPress}
      title={item.client.name}
      titleStyle={[{ fontWeight: '600' }, !item.active && { opacity: 0.5 }]}
      description={
        <View>
          <Text variant="bodySmall">
            {item.cadence} · next {formatDate(item.nextRunAt)}
          </Text>
          {!item.active && <Text variant="bodySmall" style={{ opacity: 0.7 }}>Paused</Text>}
        </View>
      }
      right={() => (
        <Card.Content style={{ justifyContent: 'center' }}>
          <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
            {formatMoney(total, currency)}
          </Text>
        </Card.Content>
      )}
    />
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: 16, bottom: 16 },
});
