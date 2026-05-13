import { StyleSheet, View } from 'react-native';
import { Chip, List, Text, useTheme } from 'react-native-paper';
import type { Product } from '../api/products.api';
import { formatMoney } from '../utils/format';

interface ProductListItemProps {
  product: Product;
  currency: string;
  onPress?: () => void;
}

export function ProductListItem({ product, currency, onPress }: ProductListItemProps) {
  const theme = useTheme();
  const sub = [product.unit ?? '', product.active ? '' : 'inactive']
    .filter(Boolean)
    .join(' · ');

  const stock = parseFloat(product.stockOnHand);
  const threshold = parseFloat(product.lowStockThreshold);
  const isLow = product.trackStock && stock <= threshold;

  return (
    <List.Item
      onPress={onPress}
      title={product.name}
      titleStyle={[styles.title, !product.active && styles.dim]}
      description={sub || undefined}
      right={() => (
        <View style={styles.right}>
          <Text variant="bodyMedium" style={styles.price}>
            {formatMoney(product.price, currency)}
          </Text>
          {product.trackStock && (
            <Chip
              compact
              mode="flat"
              style={{
                backgroundColor: isLow ? theme.colors.errorContainer : theme.colors.surfaceVariant,
                marginTop: 2,
                height: 22,
              }}
              textStyle={{
                fontSize: 11,
                color: isLow ? theme.colors.onErrorContainer : theme.colors.onSurface,
              }}
            >
              {`${stock} in stock`}
            </Chip>
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: '600' },
  dim: { opacity: 0.5 },
  right: { justifyContent: 'center', alignItems: 'flex-end' },
  price: { fontWeight: '600' },
});
