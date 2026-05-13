import { StyleSheet } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';

interface MetricCardProps {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'warning';
}

export function MetricCard({ label, value, tone = 'default' }: MetricCardProps) {
  const theme = useTheme();
  const accent =
    tone === 'success'
      ? theme.colors.primary
      : tone === 'warning'
      ? theme.colors.error
      : theme.colors.onSurface;

  return (
    <Card style={styles.card} mode="contained">
      <Card.Content style={styles.content}>
        <Text variant="labelSmall" style={styles.label}>
          {label.toUpperCase()}
        </Text>
        <Text variant="titleLarge" style={[styles.value, { color: accent }]} numberOfLines={1}>
          {value}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, minWidth: 140, borderRadius: 16 },
  content: { gap: 4, paddingVertical: 14 },
  label: { opacity: 0.6, letterSpacing: 0.6 },
  value: { fontWeight: '700' },
});
