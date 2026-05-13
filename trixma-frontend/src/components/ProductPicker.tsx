import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Button as PaperButton,
  List,
  Modal,
  Portal,
  Searchbar,
  Text,
  useTheme,
} from 'react-native-paper';
import { useProductsList } from '../hooks/useProducts';
import { LoadingState, ErrorState, EmptyState } from './ui/StateViews';
import { extractErrorMessage } from '../api/client';
import { formatMoney } from '../utils/format';
import type { Product } from '../api/products.api';

interface ProductPickerProps {
  visible: boolean;
  currency: string;
  onDismiss: () => void;
  onSelect: (product: Product) => void;
}

// Modal that lets the user pick from their saved products to fill an invoice
// line item. Standalone so it can be triggered from any line item row.
export function ProductPicker({ visible, currency, onDismiss, onSelect }: ProductPickerProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const products = useProductsList();

  const filtered = useMemo(() => {
    if (!products.data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return products.data;
    return products.data.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q),
    );
  }, [products.data, query]);

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: theme.colors.background }]}
      >
        <Text variant="titleMedium" style={styles.title}>Pick from catalog</Text>
        <Searchbar
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name"
          style={styles.search}
        />
        <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
          {products.isLoading ? (
            <LoadingState />
          ) : products.isError ? (
            <ErrorState
              message={extractErrorMessage(products.error)}
              onRetry={() => products.refetch()}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={query ? 'No matches' : 'Catalog is empty'}
              body={query ? undefined : 'Add products in Profile → Catalog.'}
            />
          ) : (
            filtered.map((p) => (
              <List.Item
                key={p.id}
                title={p.name}
                description={[p.unit, p.description].filter(Boolean).join(' · ') || undefined}
                onPress={() => {
                  onSelect(p);
                  setQuery('');
                  onDismiss();
                }}
                right={() => (
                  <View style={styles.priceWrap}>
                    <Text variant="bodyMedium" style={styles.price}>
                      {formatMoney(p.price, currency)}
                    </Text>
                  </View>
                )}
              />
            ))
          )}
        </ScrollView>
        <PaperButton mode="text" onPress={onDismiss} style={styles.close}>
          Close
        </PaperButton>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: {
    // backgroundColor injected inline from theme
    margin: 24,
    padding: 16,
    borderRadius: 8,
    maxHeight: '80%',
    gap: 12,
  },
  title: { fontWeight: '600' },
  search: { elevation: 0 },
  list: { maxHeight: 400 },
  priceWrap: { justifyContent: 'center' },
  price: { fontWeight: '600' },
  close: { alignSelf: 'flex-end' },
});
