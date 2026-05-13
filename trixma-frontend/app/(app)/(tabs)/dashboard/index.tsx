import { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Card, Divider, FAB, Text, useTheme } from 'react-native-paper';
import { BrandGradient } from '../../../../src/components/BrandGradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';

import { Screen } from '../../../../src/components/ui/Screen';
import { Button } from '../../../../src/components/ui/Button';
import { MetricCard } from '../../../../src/components/MetricCard';
import { InvoiceListItem } from '../../../../src/components/InvoiceListItem';
import { Skeleton, SkeletonCard, SkeletonRow } from '../../../../src/components/Skeleton';
import { useAuth } from '../../../../src/hooks/useAuth';
import { getDashboardOverview } from '../../../../src/api/dashboard.api';
import { extractErrorMessage } from '../../../../src/api/client';
import { formatMoney } from '../../../../src/utils/format';
import { mediaUrl } from '../../../../src/utils/media';
import { DrawerToggleButton } from '../../../../src/components/DrawerToggleButton';

interface QuickAction {
  label: string;
  icon: string;
  href: string;
  tint?: 'primary' | 'secondary';
}

const QUICK_ACTIONS: QuickAction[] = [
  { label: 'New invoice', icon: 'file-document-plus-outline', href: '/invoices/new', tint: 'primary' },
  { label: 'New client', icon: 'account-plus-outline', href: '/clients/new' },
  { label: 'Invoices', icon: 'file-document-outline', href: '/invoices' },
  { label: 'Clients', icon: 'account-group-outline', href: '/clients' },
];

export default function DashboardScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const currency = user?.currency ?? 'USD';

  const overview = useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboardOverview,
  });

  const onRefresh = useCallback(() => {
    overview.refetch();
  }, [overview]);

  const initial = user?.name?.trim().charAt(0).toUpperCase() || '?';
  const logoUri = mediaUrl(user?.logoUrl);
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Dashboard',
          headerLeft: () => <DrawerToggleButton />,
          headerShadowVisible: false,
        }}
      />
      <View style={{ flex: 1 }}>
        <Screen
          scroll
          refreshControl={
            <RefreshControl refreshing={overview.isRefetching} onRefresh={onRefresh} />
          }
        >
          <BrandGradient variant="soft" radius={20} style={styles.heroGradient}>
            <View style={styles.heroContent}>
              {logoUri
                ? <Avatar.Image size={48} source={{ uri: logoUri }} />
                : <Avatar.Text size={48} label={initial} />}
              <View style={styles.heroText}>
                <Text variant="titleMedium" style={styles.heroName}>Hi {firstName} 👋</Text>
                <Text variant="bodySmall" style={styles.dim}>
                  Here's where things stand today.
                </Text>
              </View>
            </View>
          </BrandGradient>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickRow}
          >
            {QUICK_ACTIONS.map((qa) => (
              <QuickActionTile
                key={qa.href}
                label={qa.label}
                icon={qa.icon}
                tint={qa.tint}
                onPress={() => router.push(qa.href as never)}
              />
            ))}
          </ScrollView>

          {overview.isLoading ? (
            <DashboardSkeleton />
          ) : overview.isError ? (
            <View style={styles.center}>
              <Text variant="bodyMedium" style={styles.error}>
                {extractErrorMessage(overview.error, 'Could not load dashboard')}
              </Text>
              <Button label="Retry" mode="outlined" onPress={() => overview.refetch()} />
            </View>
          ) : overview.data ? (
            <>
              <View style={styles.row}>
                <MetricCard label="Invoices" value={String(overview.data.invoiceCount)} />
                <MetricCard
                  label="Total invoiced"
                  value={formatMoney(overview.data.totalInvoiced, currency)}
                />
              </View>
              <View style={styles.row}>
                <MetricCard
                  label="Outstanding"
                  tone="warning"
                  value={formatMoney(overview.data.totalOutstanding, currency)}
                />
                <MetricCard
                  label="Paid"
                  tone="success"
                  value={formatMoney(overview.data.totalPaid, currency)}
                />
              </View>
              <View style={styles.row}>
                <MetricCard
                  label="Overdue"
                  tone={overview.data.overdueCount > 0 ? 'warning' : 'default'}
                  value={String(overview.data.overdueCount)}
                />
                <MetricCard
                  label="Clients"
                  value={String(overview.data.clientCount)}
                />
              </View>

              <View style={styles.sectionHeader}>
                <Text variant="titleMedium" style={styles.sectionTitle}>Recent invoices</Text>
                {overview.data.recentInvoices.length > 0 ? (
                  <Text
                    variant="bodySmall"
                    style={[styles.sectionAction, { color: theme.colors.primary }]}
                    onPress={() => router.push('/invoices')}
                  >
                    View all
                  </Text>
                ) : null}
              </View>

              {overview.data.recentInvoices.length === 0 ? (
                <Card mode="contained" style={styles.emptyCard}>
                  <Card.Content style={styles.emptyContent}>
                    <MaterialCommunityIcons
                      name="file-document-outline"
                      size={36}
                      color={theme.colors.onSurfaceVariant}
                    />
                    <Text variant="bodyMedium" style={styles.dim}>
                      No invoices yet — create one to get started.
                    </Text>
                    <Button
                      label="New invoice"
                      icon="plus"
                      mode="contained-tonal"
                      onPress={() => router.push('/invoices/new')}
                    />
                  </Card.Content>
                </Card>
              ) : (
                <Card mode="outlined" style={styles.listCard}>
                  {overview.data.recentInvoices.map((invoice, idx) => (
                    <View key={invoice.id}>
                      <InvoiceListItem
                        invoice={invoice}
                        currency={invoice.currency ?? currency}
                        onPress={() => router.push(`/invoices/${invoice.id}`)}
                      />
                      {idx < overview.data.recentInvoices.length - 1 && <Divider />}
                    </View>
                  ))}
                </Card>
              )}
            </>
          ) : null}
        </Screen>

        <FAB
          icon="plus"
          label="New invoice"
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          color={theme.colors.onPrimary}
          onPress={() => router.push('/invoices/new')}
        />
      </View>
    </>
  );
}

function QuickActionTile({
  label,
  icon,
  tint,
  onPress,
}: {
  label: string;
  icon: string;
  tint?: 'primary' | 'secondary';
  onPress: () => void;
}) {
  const theme = useTheme();
  const bg =
    tint === 'primary'
      ? theme.colors.primaryContainer
      : tint === 'secondary'
      ? theme.colors.secondaryContainer
      : theme.colors.surfaceVariant;
  const fg =
    tint === 'primary'
      ? theme.colors.onPrimaryContainer
      : tint === 'secondary'
      ? theme.colors.onSecondaryContainer
      : theme.colors.onSurfaceVariant;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.qa,
        { backgroundColor: bg, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <MaterialCommunityIcons name={icon as never} size={22} color={fg} />
      <Text variant="labelMedium" style={[styles.qaLabel, { color: fg }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function DashboardSkeleton() {
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.row}>
        <SkeletonCard height={88} />
        <SkeletonCard height={88} />
      </View>
      <View style={styles.row}>
        <SkeletonCard height={88} />
        <SkeletonCard height={88} />
      </View>
      <Skeleton width="40%" height={18} style={{ marginTop: 12 }} />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { marginBottom: 0 },
  heroGradient: { marginBottom: 0 },
  heroContent: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, paddingHorizontal: 16 },
  heroText: { flex: 1, gap: 2 },
  heroName: { fontWeight: '700' },
  dim: { opacity: 0.7 },
  quickRow: { gap: 10, paddingVertical: 4 },
  qa: {
    minWidth: 110,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  qaLabel: { fontWeight: '600' },
  row: { flexDirection: 'row', gap: 12 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  sectionTitle: { fontWeight: '600' },
  sectionAction: { fontWeight: '600' },
  listCard: { paddingVertical: 4 },
  emptyCard: {},
  emptyContent: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  center: { alignItems: 'center', gap: 12, paddingVertical: 32 },
  error: { textAlign: 'center' },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    borderRadius: 16,
  },
});
