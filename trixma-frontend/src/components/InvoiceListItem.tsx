import { StyleSheet, View } from 'react-native';
import { List, Text } from 'react-native-paper';
import { formatDate, formatMoney } from '../utils/format';
import { StatusChip } from './StatusChip';
import type { InvoiceStatus } from '../api/invoices.api';

// Minimal shape so dashboard's RecentInvoice and the list endpoint's row both fit.
interface InvoiceRow {
  invoiceNumber: string;
  totalAmount: string;
  status: InvoiceStatus;
  createdAt: string;
  client: { name: string };
}

interface InvoiceListItemProps {
  invoice: InvoiceRow;
  currency: string;
  onPress?: () => void;
}

export function InvoiceListItem({ invoice, currency, onPress }: InvoiceListItemProps) {
  return (
    <List.Item
      onPress={onPress}
      title={`#${invoice.invoiceNumber}`}
      titleStyle={styles.title}
      description={
        <View style={styles.meta}>
          <Text variant="bodySmall" numberOfLines={1}>
            {invoice.client.name}
          </Text>
          <Text variant="bodySmall" style={styles.dim}>
            {formatDate(invoice.createdAt)}
          </Text>
        </View>
      }
      right={() => (
        <View style={styles.right}>
          <Text variant="bodyMedium" style={styles.amount}>
            {formatMoney(invoice.totalAmount, currency)}
          </Text>
          <StatusChip status={invoice.status} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: '600' },
  meta: { gap: 2 },
  dim: { opacity: 0.6 },
  right: { alignItems: 'flex-end', gap: 6, justifyContent: 'center' },
  amount: { fontWeight: '600' },
});
