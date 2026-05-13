import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Button as PaperButton,
  HelperText,
  List,
  Modal,
  Portal,
  Searchbar,
  Text,
  TouchableRipple,
  useTheme,
} from 'react-native-paper';
import { useClientsList } from '../hooks/useClients';
import { LoadingState, ErrorState, EmptyState } from './ui/StateViews';
import { extractErrorMessage } from '../api/client';

interface ClientPickerProps {
  selectedId: string;
  onSelect: (id: string, name: string) => void;
  error?: string;
}

export function ClientPicker({ selectedId, onSelect, error }: ClientPickerProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const clients = useClientsList();

  const selected = clients.data?.find((c) => c.id === selectedId);

  const filtered = useMemo(() => {
    if (!clients.data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return clients.data;
    return clients.data.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q),
    );
  }, [clients.data, query]);

  return (
    <View style={styles.wrapper}>
      <Text variant="labelMedium" style={styles.label}>CLIENT *</Text>
      <TouchableRipple
        onPress={() => setOpen(true)}
        style={[styles.field, { borderColor: theme.colors.outline }]}
      >
        <View style={styles.fieldRow}>
          <Text variant="bodyLarge" style={selected ? undefined : styles.placeholder}>
            {selected?.name ?? 'Pick a client…'}
          </Text>
          <Text style={styles.chevron}>›</Text>
        </View>
      </TouchableRipple>
      {!!error && (
        <HelperText type="error" visible>{error}</HelperText>
      )}

      <Portal>
        <Modal
          visible={open}
          onDismiss={() => setOpen(false)}
          contentContainerStyle={[styles.modal, { backgroundColor: theme.colors.background }]}
        >
          <Text variant="titleMedium" style={styles.modalTitle}>Choose client</Text>
          <Searchbar
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name or email"
            style={styles.search}
          />
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {clients.isLoading ? (
              <LoadingState />
            ) : clients.isError ? (
              <ErrorState
                message={extractErrorMessage(clients.error)}
                onRetry={() => clients.refetch()}
              />
            ) : filtered.length === 0 ? (
              <EmptyState
                title={query ? 'No matches' : 'No clients yet'}
                body={query ? undefined : 'Add a client first from the Clients tab.'}
              />
            ) : (
              filtered.map((c) => (
                <List.Item
                  key={c.id}
                  title={c.name}
                  description={c.email ?? c.phone ?? undefined}
                  onPress={() => {
                    onSelect(c.id, c.name);
                    setOpen(false);
                    setQuery('');
                  }}
                  right={(props) =>
                    c.id === selectedId ? <List.Icon {...props} icon="check" /> : null
                  }
                />
              ))
            )}
          </ScrollView>
          <PaperButton mode="text" onPress={() => setOpen(false)} style={styles.close}>
            Close
          </PaperButton>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 4, marginBottom: 4 },
  label: { opacity: 0.7, letterSpacing: 0.5 },
  field: { borderWidth: 1, borderRadius: 4, padding: 12 },
  fieldRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  placeholder: { opacity: 0.55 },
  chevron: { fontSize: 20, opacity: 0.5 },
  modal: {
    margin: 24,
    padding: 16,
    borderRadius: 8,
    maxHeight: '80%',
    gap: 12,
  },
  modalTitle: { fontWeight: '600' },
  search: { elevation: 0 },
  list: { maxHeight: 400 },
  close: { alignSelf: 'flex-end' },
});
