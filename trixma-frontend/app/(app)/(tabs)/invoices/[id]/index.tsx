import { useState } from 'react';
import { Alert, Share, StyleSheet, View } from 'react-native';
import { Card, Divider, IconButton, List, Menu, Text, useTheme } from 'react-native-paper';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '../../../../../src/components/ui/Screen';
import { Button } from '../../../../../src/components/ui/Button';
import { ErrorState } from '../../../../../src/components/ui/StateViews';
import { Skeleton, SkeletonCard, SkeletonRow } from '../../../../../src/components/Skeleton';
import { StatusChip } from '../../../../../src/components/StatusChip';
import { BrandGradient } from '../../../../../src/components/BrandGradient';
import { RecordPaymentDialog } from '../../../../../src/components/RecordPaymentDialog';
import {
  useConvertEstimate,
  useInvoice,
  useUpdateInvoice,
  useDeleteInvoice,
  useDuplicateInvoice,
  useInvoiceEvents,
  useSendInvoice,
  useShareInvoice,
} from '../../../../../src/hooks/useInvoices';
import { useDeletePayment, usePaymentsList, useRecordPayment } from '../../../../../src/hooks/usePayments';
import { useAuth } from '../../../../../src/hooks/useAuth';
import { extractErrorMessage } from '../../../../../src/api/client';
import { showError, showSuccess, showSnackbar } from '../../../../../src/store/snackbar.store';
import { formatDate, formatMoney } from '../../../../../src/utils/format';
import { downloadAndShareInvoicePdf } from '../../../../../src/utils/pdf';
import { mediaUrl } from '../../../../../src/utils/media';
import type { InvoiceEvent, InvoiceItem, InvoiceStatus } from '../../../../../src/api/invoices.api';
import type { Payment } from '../../../../../src/api/payments.api';

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const userCurrency = user?.currency ?? 'USD';

  const invoice = useInvoice(id);
  const events = useInvoiceEvents(id);
  const update = useUpdateInvoice();
  const del = useDeleteInvoice();
  const dup = useDuplicateInvoice();
  const send = useSendInvoice();
  const share = useShareInvoice();
  const convert = useConvertEstimate();
  const payments = usePaymentsList(id);
  const recordPayment = useRecordPayment(id ?? '');
  const deletePayment = useDeletePayment(id ?? '');

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const currency = invoice.data?.currency ?? userCurrency;
  const totalAmountNum = parseFloat(invoice.data?.totalAmount ?? '0') || 0;
  const amountPaidNum = parseFloat(invoice.data?.amountPaid ?? '0') || 0;
  const balanceDue = Math.max(0, totalAmountNum - amountPaidNum);
  const hasPayments = amountPaidNum > 0;
  const canRecord =
    !!invoice.data && invoice.data.status !== 'cancelled' && balanceDue > 0;

  const onSendEmail = () => {
    if (!invoice.data) return;
    const to = invoice.data.client.email;
    if (!to) {
      showSnackbar('No client email — edit the client to add one before sending.');
      return;
    }
    Alert.alert('Send invoice?', `An email with the PDF attached will be sent to ${to}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Send',
        onPress: () =>
          send.mutate(id!, {
            onSuccess: ({ to: sentTo }) => showSuccess(`Invoice emailed to ${sentTo}`),
            onError: (err) => showError(extractErrorMessage(err, 'Could not send')),
          }),
      },
    ]);
  };

  const onConvert = () => {
    Alert.alert('Convert to invoice?', 'A new invoice will be created with the same items. The estimate stays as-is for your records.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Convert',
        onPress: () =>
          convert.mutate(id!, {
            onSuccess: (newInv) => router.replace(`/invoices/${newInv.id}`),
            onError: (err) => showError(extractErrorMessage(err, 'Could not convert')),
          }),
      },
    ]);
  };

  const onShareLink = () => {
    if (!invoice.data) return;
    share.mutate(id!, {
      onSuccess: async (token) => {
        const url = mediaUrl(`/public/invoices/${token}`);
        if (!url) return;
        try {
          await Share.share({ message: `Invoice ${invoice.data!.invoiceNumber}: ${url}`, url });
        } catch { /* user cancelled */ }
      },
      onError: (err) => showError(extractErrorMessage(err, 'Could not generate link')),
    });
  };

  const setStatus = (next: InvoiceStatus) => {
    update.mutate(
      { id: id!, input: { status: next } },
      { onError: (err) => showError(extractErrorMessage(err, 'Could not update status')) },
    );
  };

  const onDuplicate = () => {
    dup.mutate(id!, {
      onSuccess: (copy) => router.replace(`/invoices/${copy.id}`),
      onError: (err) => showError(extractErrorMessage(err, 'Could not duplicate')),
    });
  };

  const onSharePdf = async () => {
    if (!invoice.data) return;
    setPdfBusy(true);
    try {
      await downloadAndShareInvoicePdf(invoice.data.id, invoice.data.invoiceNumber);
    } catch (err) {
      showError(extractErrorMessage(err, 'Could not share PDF'));
    } finally {
      setPdfBusy(false);
    }
  };

  const onDelete = () => {
    Alert.alert('Delete invoice?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          del.mutate(id!, {
            onSuccess: () => router.back(),
            onError: (err) => showError(extractErrorMessage(err, 'Could not delete')),
          }),
      },
    ]);
  };

  const HeaderMenu = () => {
    if (!invoice.data) return null;
    return (
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={<IconButton icon="dots-vertical" onPress={() => setMenuOpen(true)} />}
      >
        <Menu.Item
          leadingIcon="pencil-outline"
          title="Edit"
          onPress={() => { setMenuOpen(false); router.push(`/invoices/${id}/edit`); }}
        />
        <Menu.Item
          leadingIcon="link-variant"
          title="Share public link"
          onPress={() => { setMenuOpen(false); onShareLink(); }}
        />
        <Menu.Item
          leadingIcon="file-pdf-box"
          title="Download PDF"
          onPress={() => { setMenuOpen(false); onSharePdf(); }}
        />
        <Menu.Item
          leadingIcon="content-copy"
          title="Duplicate"
          onPress={() => { setMenuOpen(false); onDuplicate(); }}
        />
        <Divider />
        <Menu.Item
          leadingIcon="trash-can-outline"
          title="Delete"
          onPress={() => { setMenuOpen(false); onDelete(); }}
          titleStyle={{ color: theme.colors.error }}
        />
      </Menu>
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: invoice.data ? `#${invoice.data.invoiceNumber}` : 'Invoice',
          headerRight: () => (invoice.data ? <HeaderMenu /> : null),
          headerShadowVisible: false,
        }}
      />
      <View style={{ flex: 1 }}>
        <Screen scroll contentContainerStyle={{ paddingBottom: 96 }}>
          {invoice.isLoading ? (
            <DetailSkeleton />
          ) : invoice.isError ? (
            <>
              <ErrorState
                message={extractErrorMessage(invoice.error)}
                onRetry={() => invoice.refetch()}
              />
              <Button
                label="Back to invoices"
                mode="outlined"
                onPress={() => router.replace('/invoices')}
              />
            </>
          ) : invoice.data ? (
            <>
              <BrandGradient variant="soft" radius={18} style={styles.heroCard}>
                <View style={styles.heroContent}>
                  <View style={styles.heroTop}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="labelMedium" style={styles.dim}>
                        #{invoice.data.invoiceNumber}
                      </Text>
                      <Text variant="titleMedium" style={styles.bold} numberOfLines={1}>
                        {invoice.data.client.name}
                      </Text>
                      {invoice.data.client.email ? (
                        <Text variant="bodySmall" style={styles.dim} numberOfLines={1}>
                          {invoice.data.client.email}
                        </Text>
                      ) : null}
                    </View>
                    <StatusChip status={invoice.data.status} compact={false} />
                  </View>

                  <View style={styles.heroAmountRow}>
                    <View>
                      <Text variant="bodySmall" style={styles.dim}>
                        {hasPayments && balanceDue > 0 ? 'Balance due' : 'Total'}
                      </Text>
                      <Text
                        variant="headlineMedium"
                        style={[
                          styles.bigAmount,
                          {
                            color:
                              balanceDue > 0 && invoice.data.status === 'overdue'
                                ? theme.colors.error
                                : theme.colors.onSurface,
                          },
                        ]}
                      >
                        {formatMoney(
                          hasPayments && balanceDue > 0 ? balanceDue : invoice.data.totalAmount,
                          currency,
                        )}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text variant="bodySmall" style={styles.dim}>Due</Text>
                      <Text variant="bodyMedium">{formatDate(invoice.data.dueDate)}</Text>
                    </View>
                  </View>

                  <Text variant="bodySmall" style={[styles.dim, { marginTop: 6 }]}>
                    Issued {formatDate(invoice.data.createdAt)}
                  </Text>
                </View>
              </BrandGradient>

              <Card mode="outlined">
                <Card.Content>
                  <Text variant="titleSmall" style={styles.sectionTitle}>ITEMS</Text>
                  {invoice.data.items.map((item, idx) => (
                    <View key={item.id}>
                      <ItemRow item={item} currency={currency} />
                      {idx < invoice.data.items.length - 1 && <Divider style={styles.itemDivider} />}
                    </View>
                  ))}
                  <Divider style={styles.totalDivider} />
                  <View style={styles.totalRow}>
                    <Text variant="bodyMedium" style={styles.dim}>Subtotal</Text>
                    <Text variant="bodyMedium">{formatMoney(invoice.data.subtotal, currency)}</Text>
                  </View>
                  {invoice.data.discountType !== 'none' &&
                    parseFloat(invoice.data.discountAmount) > 0 && (
                      <View style={styles.totalRow}>
                        <Text variant="bodyMedium" style={styles.dim}>
                          {invoice.data.discountType === 'percentage'
                            ? `Discount (${parseFloat(invoice.data.discountValue)}%)`
                            : 'Discount'}
                        </Text>
                        <Text variant="bodyMedium">- {formatMoney(invoice.data.discountAmount, currency)}</Text>
                      </View>
                    )}
                  {parseFloat(invoice.data.taxRate) > 0 && (
                    <View style={styles.totalRow}>
                      <Text variant="bodyMedium" style={styles.dim}>
                        Tax ({parseFloat(invoice.data.taxRate)}%)
                      </Text>
                      <Text variant="bodyMedium">{formatMoney(invoice.data.taxAmount, currency)}</Text>
                    </View>
                  )}
                  <Divider style={styles.totalDivider} />
                  <View style={styles.totalRow}>
                    <Text variant="titleMedium" style={styles.bold}>Total</Text>
                    <Text variant="titleMedium" style={styles.bold}>
                      {formatMoney(invoice.data.totalAmount, currency)}
                    </Text>
                  </View>
                  {hasPayments && (
                    <>
                      <View style={styles.totalRow}>
                        <Text variant="bodyMedium" style={styles.dim}>Paid</Text>
                        <Text variant="bodyMedium">- {formatMoney(invoice.data.amountPaid, currency)}</Text>
                      </View>
                      <View style={styles.totalRow}>
                        <Text variant="titleMedium" style={styles.bold}>
                          {balanceDue > 0 ? 'Balance due' : 'Fully paid'}
                        </Text>
                        <Text variant="titleMedium" style={styles.bold}>
                          {formatMoney(balanceDue, currency)}
                        </Text>
                      </View>
                    </>
                  )}
                </Card.Content>
              </Card>

              {invoice.data.terms && (
                <Card mode="outlined">
                  <Card.Content>
                    <Text variant="titleSmall" style={styles.sectionTitle}>TERMS</Text>
                    <Text variant="bodyMedium">{invoice.data.terms}</Text>
                  </Card.Content>
                </Card>
              )}

              {invoice.data.notes && (
                <Card mode="outlined">
                  <Card.Content>
                    <Text variant="titleSmall" style={styles.sectionTitle}>NOTES</Text>
                    <Text variant="bodyMedium">{invoice.data.notes}</Text>
                  </Card.Content>
                </Card>
              )}

              <PaymentsCard
                payments={payments.data ?? []}
                currency={currency}
                busy={deletePayment.isPending}
                onDelete={(p) =>
                  Alert.alert('Delete payment?', `Removing ${formatMoney(p.amount, currency)}.`, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () =>
                        deletePayment.mutate(p.id, {
                          onError: (err) => showError(extractErrorMessage(err, 'Could not delete')),
                        }),
                    },
                  ])
                }
              />

              <SecondaryActions
                status={invoice.data.status}
                isEstimate={invoice.data.documentType === 'estimate'}
                busy={update.isPending || convert.isPending}
                onTransition={setStatus}
                onConvert={onConvert}
              />

              <ActivityLog events={events.data ?? []} />
            </>
          ) : null}
        </Screen>

        {invoice.data ? (
          <StickyActionBar
            status={invoice.data.status}
            isEstimate={invoice.data.documentType === 'estimate'}
            canRecord={canRecord}
            balanceDue={balanceDue}
            currency={currency}
            sendBusy={send.isPending}
            convertBusy={convert.isPending}
            updateBusy={update.isPending}
            onRecord={() => setPaymentDialogOpen(true)}
            onSend={onSendEmail}
            onConvert={onConvert}
            onMarkSent={() => setStatus('sent')}
            onMarkPaid={() => setStatus('paid')}
            onRestore={() => setStatus('draft')}
          />
        ) : null}
      </View>

      <RecordPaymentDialog
        visible={paymentDialogOpen}
        onDismiss={() => setPaymentDialogOpen(false)}
        defaultAmount={balanceDue}
        loading={recordPayment.isPending}
        onSubmit={(input) =>
          recordPayment.mutate(input, {
            onSuccess: () => setPaymentDialogOpen(false),
            onError: (err) => showError(extractErrorMessage(err, 'Could not record payment')),
          })
        }
      />
    </>
  );
}

interface StickyActionBarProps {
  status: InvoiceStatus;
  isEstimate: boolean;
  canRecord: boolean;
  balanceDue: number;
  currency: string;
  sendBusy: boolean;
  convertBusy: boolean;
  updateBusy: boolean;
  onRecord: () => void;
  onSend: () => void;
  onConvert: () => void;
  onMarkSent: () => void;
  onMarkPaid: () => void;
  onRestore: () => void;
}

// Sticky bar at the bottom of the screen with the most relevant action(s)
// based on invoice status. Keeps the long detail scroll uncluttered.
function StickyActionBar(props: StickyActionBarProps) {
  const theme = useTheme();
  const {
    status, isEstimate, canRecord, balanceDue, currency,
    sendBusy, convertBusy, updateBusy,
    onRecord, onSend, onConvert, onMarkSent, onMarkPaid, onRestore,
  } = props;

  let primary: { label: string; icon: string; onPress: () => void; loading?: boolean } | null = null;
  let secondary: { label: string; icon: string; onPress: () => void; loading?: boolean } | null = null;

  if (isEstimate) {
    primary = { label: 'Convert to invoice', icon: 'file-swap-outline', onPress: onConvert, loading: convertBusy };
    secondary = { label: 'Send', icon: 'email-outline', onPress: onSend, loading: sendBusy };
  } else if (status === 'cancelled') {
    primary = { label: 'Restore as draft', icon: 'restore', onPress: onRestore, loading: updateBusy };
  } else if (status === 'paid') {
    secondary = { label: 'Send receipt', icon: 'email-outline', onPress: onSend, loading: sendBusy };
  } else if (status === 'draft') {
    primary = { label: 'Send by email', icon: 'email-outline', onPress: onSend, loading: sendBusy };
    secondary = { label: 'Mark sent', icon: 'check', onPress: onMarkSent, loading: updateBusy };
  } else if (canRecord) {
    primary = {
      label: `Record payment · ${formatMoney(balanceDue, currency)}`,
      icon: 'cash-plus',
      onPress: onRecord,
    };
    secondary = { label: 'Mark paid', icon: 'check', onPress: onMarkPaid, loading: updateBusy };
  }

  if (!primary && !secondary) return null;

  return (
    <View style={[styles.bar, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.outlineVariant }]}>
      {secondary ? (
        <Button
          label={secondary.label}
          mode="outlined"
          icon={secondary.icon}
          loading={secondary.loading}
          onPress={secondary.onPress}
          style={{ flex: 1 }}
        />
      ) : null}
      {primary ? (
        <Button
          label={primary.label}
          mode="contained"
          icon={primary.icon}
          loading={primary.loading}
          onPress={primary.onPress}
          style={{ flex: secondary ? 1.4 : 1 }}
        />
      ) : null}
    </View>
  );
}

interface SecondaryActionsProps {
  status: InvoiceStatus;
  isEstimate: boolean;
  busy: boolean;
  onTransition: (next: InvoiceStatus) => void;
  onConvert: () => void;
}

// Less-frequent status transitions (Mark unpaid, Cancel) live below the
// payments card. Common ones live in the sticky action bar.
function SecondaryActions({ status, isEstimate, busy, onTransition }: SecondaryActionsProps) {
  if (isEstimate) return null;

  const buttons: Array<{ label: string; mode: 'outlined' | 'contained-tonal'; next: InvoiceStatus; icon: string }> = [];

  if (status === 'paid') {
    buttons.push({ label: 'Mark as unpaid', mode: 'outlined', next: 'sent', icon: 'undo' });
  }
  if (status !== 'cancelled' && status !== 'paid') {
    buttons.push({ label: 'Cancel invoice', mode: 'outlined', next: 'cancelled', icon: 'close-circle-outline' });
  }

  if (buttons.length === 0) return null;

  return (
    <View style={{ gap: 8 }}>
      {buttons.map((b) => (
        <Button
          key={b.next}
          label={b.label}
          mode={b.mode}
          icon={b.icon}
          loading={busy}
          onPress={() => onTransition(b.next)}
        />
      ))}
    </View>
  );
}

interface PaymentsCardProps {
  payments: Payment[];
  currency: string;
  busy?: boolean;
  onDelete: (p: Payment) => void;
}

function PaymentsCard({ payments, currency, busy, onDelete }: PaymentsCardProps) {
  if (payments.length === 0) return null;
  return (
    <Card mode="outlined">
      <Card.Content>
        <Text variant="titleSmall" style={styles.sectionTitle}>PAYMENTS</Text>
        {payments.map((p, idx) => (
          <View key={p.id}>
            <List.Item
              title={formatMoney(p.amount, currency)}
              titleStyle={styles.bold}
              description={[formatDate(p.paidAt), p.method].filter(Boolean).join(' · ')}
              right={() => (
                <IconButton
                  icon="trash-can-outline"
                  size={20}
                  disabled={busy}
                  onPress={() => onDelete(p)}
                />
              )}
            />
            {idx < payments.length - 1 && <Divider />}
          </View>
        ))}
      </Card.Content>
    </Card>
  );
}

function ItemRow({ item, currency }: { item: InvoiceItem; currency: string }) {
  return (
    <View style={styles.item}>
      <View style={styles.itemMain}>
        <Text variant="bodyMedium" style={styles.itemName} numberOfLines={2}>
          {item.itemName}
        </Text>
        <Text variant="bodySmall" style={styles.dim}>
          {item.quantity} × {formatMoney(item.price, currency)}
        </Text>
      </View>
      <Text variant="bodyMedium" style={styles.bold}>
        {formatMoney(item.total, currency)}
      </Text>
    </View>
  );
}

function ActivityLog({ events }: { events: InvoiceEvent[] }) {
  if (events.length === 0) return null;
  return (
    <Card mode="outlined">
      <Card.Content>
        <Text variant="titleSmall" style={styles.sectionTitle}>ACTIVITY</Text>
        {events.map((ev, idx) => (
          <View key={ev.id}>
            <ActivityRow event={ev} />
            {idx < events.length - 1 && <Divider style={styles.itemDivider} />}
          </View>
        ))}
      </Card.Content>
    </Card>
  );
}

function ActivityRow({ event }: { event: InvoiceEvent }) {
  const label = describeEvent(event);
  return (
    <View style={styles.activityRow}>
      <View style={styles.activityMain}>
        <Text variant="bodyMedium">{label}</Text>
        <Text variant="bodySmall" style={styles.dim}>
          {formatRelative(event.createdAt)}
          {event.actor === 'system' ? ' · system' : ''}
        </Text>
      </View>
    </View>
  );
}

function describeEvent(ev: InvoiceEvent): string {
  switch (ev.type) {
    case 'created':
      return 'Invoice created';
    case 'status_changed': {
      const from = String(ev.payload?.from ?? '?');
      const to = String(ev.payload?.to ?? '?');
      return `Status: ${from} → ${to}`;
    }
    case 'edited': {
      const fields = Array.isArray(ev.payload?.fields) ? ev.payload.fields as string[] : [];
      return fields.length > 0 ? `Edited: ${fields.join(', ')}` : 'Edited';
    }
    case 'sent': {
      const to = ev.payload?.to ? String(ev.payload.to) : 'client';
      return `Emailed to ${to}`;
    }
    case 'viewed':
      return 'Public link opened by client';
    case 'reminder_sent': {
      const kind = ev.payload?.kind === 'after_due' ? 'after due' : 'before due';
      const days = ev.payload?.daysOffset ?? '?';
      const to = ev.payload?.to ? ` to ${ev.payload.to}` : '';
      return `Reminder sent ${days}d ${kind}${to}`;
    }
    case 'payment_recorded': {
      const amt = ev.payload?.amount;
      const method = ev.payload?.method ? ` · ${ev.payload.method}` : '';
      return `Payment recorded${amt ? `: ${amt}` : ''}${method}`;
    }
    case 'payment_deleted':
      return `Payment removed${ev.payload?.amount ? `: ${ev.payload.amount}` : ''}`;
    default:
      return ev.type;
  }
}

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffSec = Math.round((Date.now() - then) / 1000);
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86_400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 86_400 * 7) return `${Math.floor(diffSec / 86_400)}d ago`;
  return formatDate(iso);
}

function DetailSkeleton() {
  return (
    <View style={{ gap: 14 }}>
      <SkeletonCard height={140} />
      <SkeletonCard height={220} />
      <SkeletonRow />
      <SkeletonRow />
      <Skeleton width="50%" height={16} />
    </View>
  );
}

const styles = StyleSheet.create({
  heroCard: { marginBottom: 0 },
  heroContent: { gap: 14, paddingVertical: 18, paddingHorizontal: 18 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroAmountRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 4 },
  bigAmount: { fontWeight: '800', letterSpacing: -0.5, marginTop: 2 },
  bold: { fontWeight: '700' },
  dim: { opacity: 0.7 },
  sectionTitle: { letterSpacing: 0.5, opacity: 0.6, marginBottom: 8 },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  itemMain: { flex: 1, gap: 2, marginRight: 12 },
  itemName: { fontWeight: '500' },
  itemDivider: { opacity: 0.3 },
  totalDivider: { marginVertical: 12 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  activityRow: { paddingVertical: 8 },
  activityMain: { gap: 2 },
  bar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
