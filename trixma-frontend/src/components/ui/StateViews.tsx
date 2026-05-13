import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button } from './Button';
import { SkeletonRow } from '../Skeleton';

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 56, gap: 12 },
  iconBubble: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { fontWeight: '600', textAlign: 'center' },
  body: { textAlign: 'center', opacity: 0.7, maxWidth: 280 },
});

interface LoadingStateProps {
  // 'spinner' for compact dialogs/centered placeholders, 'skeleton' (default)
  // for list-style screens where shimmer rows fit better.
  variant?: 'spinner' | 'skeleton';
  rows?: number;
}

export function LoadingState({ variant = 'skeleton', rows = 4 }: LoadingStateProps = {}) {
  if (variant === 'spinner') {
    return (
      <View style={styles.wrap}>
        <ActivityIndicator size="large" />
      </View>
    );
  }
  return (
    <View>
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonRow key={i} />
      ))}
    </View>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={[styles.iconBubble, { backgroundColor: theme.colors.errorContainer }]}>
        <MaterialCommunityIcons
          name="alert-circle-outline"
          size={36}
          color={theme.colors.error}
        />
      </View>
      <Text variant="titleMedium" style={styles.title}>Something went wrong</Text>
      <Text variant="bodyMedium" style={styles.body}>{message}</Text>
      {onRetry && <Button label="Retry" mode="outlined" icon="refresh" onPress={onRetry} />}
    </View>
  );
}

interface EmptyStateProps {
  title: string;
  body?: string;
  icon?: string;
  action?: ReactNode;
}

// Default icon evokes "nothing here" — callers can pass anything from the
// MaterialCommunityIcons set for context (file-document-outline, account-off, etc.)
export function EmptyState({ title, body, icon = 'tray-remove', action }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={[styles.iconBubble, { backgroundColor: theme.colors.surfaceVariant }]}>
        <MaterialCommunityIcons
          name={icon as never}
          size={36}
          color={theme.colors.onSurfaceVariant}
        />
      </View>
      <Text variant="titleMedium" style={styles.title}>{title}</Text>
      {body && <Text variant="bodyMedium" style={styles.body}>{body}</Text>}
      {action}
    </View>
  );
}
