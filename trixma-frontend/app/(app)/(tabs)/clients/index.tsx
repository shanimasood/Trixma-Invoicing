import { RefreshControl, StyleSheet, View } from 'react-native';
import { Divider, FAB, useTheme } from 'react-native-paper';
import { Stack, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { ClientListItem } from '../../../../src/components/ClientListItem';
import { EmptyState, ErrorState } from '../../../../src/components/ui/StateViews';
import { SkeletonRow } from '../../../../src/components/Skeleton';
import { useClientsList } from '../../../../src/hooks/useClients';
import { extractErrorMessage } from '../../../../src/api/client';
import { DrawerToggleButton } from '../../../../src/components/DrawerToggleButton';

export default function ClientsListScreen() {
  const router = useRouter();
  const theme = useTheme();
  const clients = useClientsList();

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Clients',
          headerLeft: () => <DrawerToggleButton />,
          headerShadowVisible: false,
        }}
      />
      <Screen
        scroll
        refreshControl={
          <RefreshControl refreshing={clients.isRefetching} onRefresh={() => clients.refetch()} />
        }
      >
        {clients.isLoading ? (
          <View>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : clients.isError ? (
          <ErrorState
            message={extractErrorMessage(clients.error)}
            onRetry={() => clients.refetch()}
          />
        ) : clients.data && clients.data.length === 0 ? (
          <EmptyState
            icon="account-multiple-outline"
            title="No clients yet"
            body="Tap + below to add your first client."
          />
        ) : (
          <View>
            {clients.data?.map((c, idx) => (
              <View key={c.id}>
                <ClientListItem
                  client={c}
                  onPress={() => router.push(`/clients/${c.id}`)}
                />
                {idx < (clients.data?.length ?? 0) - 1 && <Divider />}
              </View>
            ))}
          </View>
        )}
      </Screen>
      <FAB
        icon="plus"
        label="New client"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        onPress={() => router.push('/clients/new')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: 16, bottom: 16, borderRadius: 16 },
});
