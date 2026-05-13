import { StyleSheet } from 'react-native';
import { Avatar, List } from 'react-native-paper';
import type { Client } from '../api/clients.api';
import { mediaUrl } from '../utils/media';

interface ClientListItemProps {
  client: Client;
  onPress?: () => void;
}

export function ClientListItem({ client, onPress }: ClientListItemProps) {
  const initial = client.name.trim().charAt(0).toUpperCase() || '?';
  const photoUri = mediaUrl(client.avatarUrl);

  return (
    <List.Item
      onPress={onPress}
      title={client.name}
      titleStyle={styles.title}
      description={client.email ?? client.phone ?? '—'}
      left={() =>
        photoUri ? (
          <Avatar.Image size={40} source={{ uri: photoUri }} style={styles.avatar} />
        ) : (
          <Avatar.Text size={40} label={initial} style={styles.avatar} />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: '600' },
  avatar: { alignSelf: 'center', marginLeft: 8 },
});
