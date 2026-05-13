import { RefreshControl, StyleSheet, View } from 'react-native';
import { Divider, FAB } from 'react-native-paper';
import { Stack, useRouter } from 'expo-router';

import { Screen } from '../../../../src/components/ui/Screen';
import { ProductListItem } from '../../../../src/components/ProductListItem';
import { EmptyState, ErrorState, LoadingState } from '../../../../src/components/ui/StateViews';
import { useProductsList } from '../../../../src/hooks/useProducts';
import { useAuth } from '../../../../src/hooks/useAuth';
import { extractErrorMessage } from '../../../../src/api/client';

export default function CatalogScreen() {
  const router = useRouter();
  const { user } = useAuth();
  // Show inactive items too on this admin screen so the user can re-enable them.
  const products = useProductsList(true);
  const currency = user?.currency ?? 'USD';

  return (
    <>
      <Stack.Screen options={{ title: 'Catalog' }} />
      <Screen
        scroll
        refreshControl={
          <RefreshControl refreshing={products.isRefetching} onRefresh={() => products.refetch()} />
        }
      >
        {products.isLoading ? (
          <LoadingState />
        ) : products.isError ? (
          <ErrorState
            message={extractErrorMessage(products.error)}
            onRetry={() => products.refetch()}
          />
        ) : products.data && products.data.length === 0 ? (
          <EmptyState
            icon="folder-open-outline"
            title="Catalog is empty"
            body="Tap + below to add a product or service. You'll be able to insert it into invoices in one tap."
          />
        ) : (
          <View>
            {products.data?.map((p, idx) => (
              <View key={p.id}>
                <ProductListItem
                  product={p}
                  currency={currency}
                  onPress={() => router.push(`/profile/catalog/${p.id}`)}
                />
                {idx < (products.data?.length ?? 0) - 1 && <Divider />}
              </View>
            ))}
          </View>
        )}
      </Screen>
      <FAB
        icon="plus"
        style={styles.fab}
        onPress={() => router.push('/profile/catalog/new')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: 16, bottom: 16 },
});
