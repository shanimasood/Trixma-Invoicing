import { RefreshControl, StyleSheet, View } from 'react-native';
import { Card, DataTable, Divider, Text, useTheme } from 'react-native-paper';
import { Stack } from 'expo-router';

import { Screen } from '../../../src/components/ui/Screen';
import { ErrorState } from '../../../src/components/ui/StateViews';
import { Skeleton, SkeletonCard } from '../../../src/components/Skeleton';
import { BarChart, type BarChartDatum } from '../../../src/components/BarChart';
import { useAuth } from '../../../src/hooks/useAuth';
import {
  useAgedReceivables,
  useRevenueByClient,
  useRevenueByMonth,
  useTaxByMonth,
} from '../../../src/hooks/useReports';
import { extractErrorMessage } from '../../../src/api/client';
import { formatMoney } from '../../../src/utils/format';
import type { AgedBucket } from '../../../src/api/reports.api';

const BUCKET_LABEL: Record<AgedBucket, string> = {
  current: 'Not yet due',
  '1-30': '1–30 days overdue',
  '31-60': '31–60 days overdue',
  '61-90': '61–90 days overdue',
  '90+': '90+ days overdue',
};

// Renders YYYY-MM as a short MMM label (e.g. "Apr"). Saves chart x-axis space.
function shortMonth(yyyymm: string): string {
  const [, m] = yyyymm.split('-');
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][
    parseInt(m, 10) - 1
  ] ?? yyyymm;
}

function compactMoney(n: number, currency: string): string {
  if (Math.abs(n) >= 1000) return `${currency} ${(n / 1000).toFixed(1)}k`;
  return formatMoney(n, currency);
}

export default function ReportsScreen() {
  const { user } = useAuth();
  const currency = user?.currency ?? 'USD';

  const monthly = useRevenueByMonth();
  const byClient = useRevenueByClient();
  const aged = useAgedReceivables();
  const tax = useTaxByMonth();

  const refreshing =
    monthly.isRefetching || byClient.isRefetching || aged.isRefetching || tax.isRefetching;
  const refreshAll = () => {
    monthly.refetch();
    byClient.refetch();
    aged.refetch();
    tax.refetch();
  };

  const monthlyChart: BarChartDatum[] = (monthly.data ?? []).map((row) => ({
    label: shortMonth(row.month.slice(0, 7)),
    value: parseFloat(String(row.revenue)) || 0,
  }));

  const taxChart: BarChartDatum[] = (tax.data ?? []).map((row) => ({
    label: shortMonth(row.month.slice(0, 7)),
    value: parseFloat(String(row.tax)) || 0,
  }));

  const monthlyTotal = monthlyChart.reduce((s, d) => s + d.value, 0);
  const taxTotal = taxChart.reduce((s, d) => s + d.value, 0);

  return (
    <>
      <Stack.Screen options={{ title: 'Reports' }} />
      <Screen
        scroll
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshAll} />}
      >
        <Text variant="bodySmall" style={styles.intro}>
          Last 12 months by default. Currency conversion isn't applied — sums
          across mixed-currency invoices are approximate.
        </Text>

        {/* Aged receivables */}
        <Card mode="outlined">
          <Card.Content>
            <Text variant="titleSmall" style={styles.sectionTitle}>AGED RECEIVABLES</Text>
            {aged.isLoading ? (
              <SkeletonCard height={140} />
            ) : aged.isError ? (
              <ErrorState
                message={extractErrorMessage(aged.error)}
                onRetry={() => aged.refetch()}
              />
            ) : (
              <DataTable>
                <DataTable.Header>
                  <DataTable.Title>Bucket</DataTable.Title>
                  <DataTable.Title numeric>Invoices</DataTable.Title>
                  <DataTable.Title numeric>Outstanding</DataTable.Title>
                </DataTable.Header>
                {aged.data?.map((row) => (
                  <DataTable.Row key={row.bucket}>
                    <DataTable.Cell>{BUCKET_LABEL[row.bucket]}</DataTable.Cell>
                    <DataTable.Cell numeric>{row.invoiceCount}</DataTable.Cell>
                    <DataTable.Cell numeric>{formatMoney(row.total, currency)}</DataTable.Cell>
                  </DataTable.Row>
                ))}
              </DataTable>
            )}
          </Card.Content>
        </Card>

        {/* Revenue by month — chart + table */}
        <Card mode="outlined">
          <Card.Content>
            <View style={styles.headerRow}>
              <Text variant="titleSmall" style={styles.sectionTitle}>REVENUE BY MONTH</Text>
              {monthly.data && monthly.data.length > 0 ? (
                <Text variant="bodySmall" style={styles.bold}>
                  Total: {formatMoney(monthlyTotal, currency)}
                </Text>
              ) : null}
            </View>
            <Text variant="bodySmall" style={styles.dim}>Cash basis (paid amount).</Text>
            {monthly.isLoading ? (
              <View style={{ gap: 8 }}>
                <Skeleton height={180} />
                <Skeleton width="40%" height={14} />
              </View>
            ) : monthly.isError ? (
              <ErrorState
                message={extractErrorMessage(monthly.error)}
                onRetry={() => monthly.refetch()}
              />
            ) : monthlyChart.length === 0 ? (
              <EmptyHint label="No revenue in the last 12 months." />
            ) : (
              <View style={{ gap: 12 }}>
                <BarChart
                  data={monthlyChart}
                  height={180}
                  formatValue={(n) => compactMoney(n, currency)}
                />
              </View>
            )}
          </Card.Content>
        </Card>

        {/* Top clients */}
        <Card mode="outlined">
          <Card.Content>
            <Text variant="titleSmall" style={styles.sectionTitle}>TOP CLIENTS</Text>
            {byClient.isLoading ? (
              <View style={{ gap: 8 }}>
                <Skeleton height={20} />
                <Skeleton height={20} />
                <Skeleton height={20} />
              </View>
            ) : byClient.isError ? (
              <ErrorState
                message={extractErrorMessage(byClient.error)}
                onRetry={() => byClient.refetch()}
              />
            ) : byClient.data && byClient.data.length === 0 ? (
              <EmptyHint label="No client revenue yet." />
            ) : (
              <View>
                {byClient.data?.map((row, idx) => (
                  <View key={row.clientId}>
                    <ClientRow
                      name={row.clientName}
                      invoices={row.invoiceCount}
                      revenue={row.revenue}
                      maxRevenue={Math.max(
                        ...(byClient.data ?? []).map((r) => parseFloat(String(r.revenue)) || 0),
                        1,
                      )}
                      currency={currency}
                    />
                    {idx < (byClient.data?.length ?? 0) - 1 && <Divider />}
                  </View>
                ))}
              </View>
            )}
          </Card.Content>
        </Card>

        {/* Tax by month */}
        <Card mode="outlined">
          <Card.Content>
            <View style={styles.headerRow}>
              <Text variant="titleSmall" style={styles.sectionTitle}>TAX COLLECTED</Text>
              {tax.data && tax.data.length > 0 ? (
                <Text variant="bodySmall" style={styles.bold}>
                  Total: {formatMoney(taxTotal, currency)}
                </Text>
              ) : null}
            </View>
            <Text variant="bodySmall" style={styles.dim}>Accrual basis: based on invoice issue date.</Text>
            {tax.isLoading ? (
              <Skeleton height={180} />
            ) : tax.isError ? (
              <ErrorState
                message={extractErrorMessage(tax.error)}
                onRetry={() => tax.refetch()}
              />
            ) : taxChart.length === 0 ? (
              <EmptyHint label="No tax recorded in the last 12 months." />
            ) : (
              <BarChart
                data={taxChart}
                height={180}
                formatValue={(n) => compactMoney(n, currency)}
              />
            )}
          </Card.Content>
        </Card>
      </Screen>
    </>
  );
}

function ClientRow({
  name,
  invoices,
  revenue,
  maxRevenue,
  currency,
}: {
  name: string;
  invoices: number;
  revenue: string | number;
  maxRevenue: number;
  currency: string;
}) {
  const theme = useTheme();
  const value = typeof revenue === 'string' ? parseFloat(revenue) : revenue;
  const pct = Math.min(100, (value / maxRevenue) * 100);
  return (
    <View style={styles.clientRow}>
      <View style={styles.clientHead}>
        <Text variant="bodyMedium" style={styles.bold} numberOfLines={1}>{name}</Text>
        <Text variant="bodyMedium" style={styles.bold}>
          {formatMoney(value, currency)}
        </Text>
      </View>
      <View style={[styles.barTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
        <View
          style={[styles.barFill, { width: `${pct}%`, backgroundColor: theme.colors.primary }]}
        />
      </View>
      <Text variant="bodySmall" style={styles.dim}>
        {invoices} invoice{invoices === 1 ? '' : 's'}
      </Text>
    </View>
  );
}

function EmptyHint({ label }: { label: string }) {
  return (
    <Text variant="bodyMedium" style={{ opacity: 0.6, paddingVertical: 12, textAlign: 'center' }}>
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  intro: { opacity: 0.7 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitle: { letterSpacing: 0.5, opacity: 0.6 },
  dim: { opacity: 0.6, marginBottom: 8 },
  bold: { fontWeight: '700' },
  clientRow: { paddingVertical: 10, gap: 6 },
  clientHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
});
