import { useState } from 'react';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';
import {
  Card,
  Divider,
  IconButton,
  List,
  SegmentedButtons,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import { Stack } from 'expo-router';

import { Screen } from '../../../src/components/ui/Screen';
import { Button } from '../../../src/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ui/StateViews';
import {
  useCreateReminder,
  useDeleteReminder,
  useRemindersList,
  useUpdateReminder,
} from '../../../src/hooks/useReminders';
import { extractErrorMessage } from '../../../src/api/client';
import { showError, showSnackbar } from '../../../src/store/snackbar.store';
import type { ReminderKind, ReminderRule } from '../../../src/api/reminders.api';

export default function RemindersScreen() {
  const reminders = useRemindersList();
  const create = useCreateReminder();
  const update = useUpdateReminder();
  const del = useDeleteReminder();

  return (
    <>
      <Stack.Screen options={{ title: 'Reminders' }} />
      <Screen
        scroll
        refreshControl={
          <RefreshControl refreshing={reminders.isRefetching} onRefresh={() => reminders.refetch()} />
        }
      >
        <Text variant="bodyMedium" style={styles.intro}>
          Auto-send polite reminder emails before or after the due date. The
          backend's daily cron checks at 02:00 server time. Requires SMTP to be
          configured.
        </Text>

        {reminders.isLoading ? (
          <LoadingState />
        ) : reminders.isError ? (
          <ErrorState
            message={extractErrorMessage(reminders.error)}
            onRetry={() => reminders.refetch()}
          />
        ) : reminders.data && reminders.data.length === 0 ? (
          <EmptyState icon="bell-outline" title="No reminders set up yet" body="Add one below — common: 3 days before, 1 day after." />
        ) : (
          <Card mode="outlined">
            <Card.Content style={{ paddingVertical: 4 }}>
              {reminders.data?.map((r, idx) => (
                <View key={r.id}>
                  <Row
                    rule={r}
                    onToggle={(active) => update.mutate({ id: r.id, input: { active } })}
                    onDelete={() => {
                      Alert.alert('Delete reminder?', undefined, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () =>
                            del.mutate(r.id, {
                              onError: (err) =>
                                showError(extractErrorMessage(err, 'Could not delete')),
                            }),
                        },
                      ]);
                    }}
                  />
                  {idx < (reminders.data?.length ?? 0) - 1 && <Divider />}
                </View>
              ))}
            </Card.Content>
          </Card>
        )}

        <AddRuleForm
          loading={create.isPending}
          onSubmit={(kind, days) =>
            create.mutate(
              { kind, daysOffset: days },
              {
                onError: (err) => showError(extractErrorMessage(err, 'Could not add')),
              },
            )
          }
        />
      </Screen>
    </>
  );
}

function Row({
  rule,
  onToggle,
  onDelete,
}: {
  rule: ReminderRule;
  onToggle: (active: boolean) => void;
  onDelete: () => void;
}) {
  const desc =
    rule.kind === 'before_due'
      ? `Send ${rule.daysOffset} day(s) BEFORE the due date`
      : `Send ${rule.daysOffset} day(s) AFTER the due date`;
  return (
    <List.Item
      title={desc}
      titleStyle={!rule.active ? { opacity: 0.5 } : undefined}
      right={() => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Switch value={rule.active} onValueChange={onToggle} />
          <IconButton icon="trash-can-outline" size={20} onPress={onDelete} />
        </View>
      )}
    />
  );
}

interface AddRuleFormProps {
  loading: boolean;
  onSubmit: (kind: ReminderKind, days: number) => void;
}

function AddRuleForm({ loading, onSubmit }: AddRuleFormProps) {
  const [kind, setKind] = useState<ReminderKind>('before_due');
  const [days, setDays] = useState('3');

  const dayNum = parseInt(days, 10);
  const valid = Number.isFinite(dayNum) && dayNum > 0 && dayNum <= 365;

  return (
    <Card mode="outlined" style={{ marginTop: 16 }}>
      <Card.Content style={{ gap: 12, paddingVertical: 12 }}>
        <Text variant="titleSmall" style={styles.formTitle}>ADD REMINDER</Text>
        <SegmentedButtons
          value={kind}
          onValueChange={(v) => setKind(v as ReminderKind)}
          buttons={[
            { value: 'before_due', label: 'Before due' },
            { value: 'after_due', label: 'After due' },
          ]}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text variant="bodyMedium">Days {kind === 'before_due' ? 'before' : 'after'}:</Text>
          <View style={{ width: 80 }}>
            <DaysInput value={days} onChange={setDays} />
          </View>
        </View>
        <Button
          label="Add reminder"
          loading={loading}
          disabled={!valid}
          onPress={() => {
            onSubmit(kind, dayNum);
            setDays('3');
          }}
        />
      </Card.Content>
    </Card>
  );
}

function DaysInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <TextInput
      mode="outlined"
      dense
      keyboardType="number-pad"
      value={value}
      onChangeText={onChange}
      maxLength={3}
    />
  );
}

const styles = StyleSheet.create({
  intro: { opacity: 0.7, marginBottom: 4 },
  formTitle: { letterSpacing: 0.5, opacity: 0.6 },
});
