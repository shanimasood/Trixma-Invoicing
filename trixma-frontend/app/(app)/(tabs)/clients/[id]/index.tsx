import { Alert, StyleSheet, View } from 'react-native';
import { Avatar, Card, Divider, IconButton, Text, useTheme } from 'react-native-paper';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '../../../../../src/components/ui/Screen';
import { Button } from '../../../../../src/components/ui/Button';
import { ErrorState } from '../../../../../src/components/ui/StateViews';
import { Skeleton, SkeletonCard } from '../../../../../src/components/Skeleton';
import {
  useClient,
  useDeleteClient,
  useDisablePortal,
  useInvitePortal,
} from '../../../../../src/hooks/useClients';
import { extractErrorMessage } from '../../../../../src/api/client';
import { showError, showSnackbar, showSuccess } from '../../../../../src/store/snackbar.store';
import { formatDate } from '../../../../../src/utils/format';
import { mediaUrl } from '../../../../../src/utils/media';

export default function ClientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const client = useClient(id);
  const del = useDeleteClient();
  const invite = useInvitePortal();
  const disablePortal = useDisablePortal();

  const onInvitePortal = () => {
    if (!client.data?.email) {
      showSnackbar('No email on file — add one before sending a portal invitation.');
      return;
    }
    invite.mutate(id!, {
      onSuccess: () => showSuccess(`Setup link emailed to ${client.data?.email}`),
      onError: (err) => showError(extractErrorMessage(err, 'Could not send')),
    });
  };

  const onDisablePortal = () => {
    Alert.alert(
      'Disable portal?',
      'The client will no longer be able to log in. Their password will be wiped.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disable',
          style: 'destructive',
          onPress: () =>
            disablePortal.mutate(id!, {
              onError: (err) => showError(extractErrorMessage(err, 'Could not disable')),
            }),
        },
      ],
    );
  };

  const onDelete = () => {
    Alert.alert(
      'Delete client?',
      'This cannot be undone. Clients with existing invoices cannot be deleted.',
      [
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
      ],
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: client.data?.name ?? 'Client',
          headerRight: () =>
            client.data ? (
              <IconButton icon="pencil" onPress={() => router.push(`/clients/${id}/edit`)} />
            ) : null,
        }}
      />
      <Screen scroll>
        {client.isLoading ? (
          <View style={{ gap: 14 }}>
            <Skeleton width={88} height={88} radius={44} style={{ alignSelf: 'center' }} />
            <SkeletonCard height={180} />
            <SkeletonCard height={120} />
          </View>
        ) : client.isError ? (
          <>
            <ErrorState
              message={extractErrorMessage(client.error)}
              onRetry={() => client.refetch()}
            />
            <Button
              label="Back to clients"
              mode="outlined"
              onPress={() => router.replace('/clients')}
            />
          </>
        ) : client.data ? (
          <>
            <View style={styles.heroRow}>
              {(() => {
                const photo = mediaUrl(client.data.avatarUrl);
                const initial = client.data.name.trim().charAt(0).toUpperCase() || '?';
                return photo ? (
                  <Avatar.Image size={88} source={{ uri: photo }} />
                ) : (
                  <Avatar.Text size={88} label={initial} />
                );
              })()}
            </View>

            <Card mode="outlined">
              <Card.Content style={styles.card}>
                <Text variant="headlineSmall" style={styles.name}>{client.data.name}</Text>
                <Divider style={styles.divider} />
                <Field label="Email" value={client.data.email ?? '—'} />
                <Field label="Phone" value={client.data.phone ?? '—'} />
                <Field label="Address" value={client.data.address ?? '—'} multiline />
                <Field label="Added" value={formatDate(client.data.createdAt)} />
              </Card.Content>
            </Card>

            <Card mode="outlined">
              <Card.Content style={styles.card}>
                <Text variant="titleSmall" style={styles.fieldLabel}>CLIENT PORTAL</Text>
                {client.data.portalEnabled ? (
                  <>
                    <Text variant="bodyMedium" style={{ marginTop: 4 }}>
                      Enabled
                      {client.data.portalLastLoginAt
                        ? ` · last login ${formatDate(client.data.portalLastLoginAt)}`
                        : ' · not logged in yet'}
                    </Text>
                    <Button
                      label="Re-send invitation email"
                      mode="contained-tonal"
                      icon="email-outline"
                      loading={invite.isPending}
                      onPress={onInvitePortal}
                    />
                    <Button
                      label="Disable portal"
                      mode="outlined"
                      loading={disablePortal.isPending}
                      onPress={onDisablePortal}
                    />
                  </>
                ) : (
                  <>
                    <Text variant="bodyMedium" style={{ marginTop: 4, opacity: 0.7 }}>
                      Let this client log in to view their invoices, balance, and history.
                    </Text>
                    <Button
                      label="Invite to portal"
                      mode="contained"
                      icon="account-arrow-right-outline"
                      loading={invite.isPending}
                      onPress={onInvitePortal}
                    />
                  </>
                )}
              </Card.Content>
            </Card>

            <Button
              label="Delete client"
              mode="outlined"
              icon="trash-can-outline"
              textColor={theme.colors.error}
              loading={del.isPending}
              onPress={onDelete}
            />
          </>
        ) : null}
      </Screen>
    </>
  );
}

function Field({ label, value, multiline }: { label: string; value: string; multiline?: boolean }) {
  return (
    <View style={styles.field}>
      <Text variant="labelMedium" style={styles.fieldLabel}>{label.toUpperCase()}</Text>
      <Text variant="bodyMedium" numberOfLines={multiline ? 8 : 1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroRow: { alignItems: 'center', marginBottom: 8 },
  card: { gap: 4, paddingVertical: 8 },
  name: { fontWeight: '700' },
  divider: { marginVertical: 8 },
  field: { gap: 2, paddingVertical: 6 },
  fieldLabel: { opacity: 0.6, letterSpacing: 0.5 },
});
