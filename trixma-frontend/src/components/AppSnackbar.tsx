import { StyleSheet } from 'react-native';
import { Snackbar, useTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useSnackbarStore } from '../store/snackbar.store';

// Mounted once at the root layout. Reads from a global store so any code
// path (axios interceptors, mutation onSuccess, async helpers) can pop a
// snackbar without prop drilling.
export function AppSnackbar() {
  const theme = useTheme();
  const visible = useSnackbarStore((s) => s.visible);
  const message = useSnackbarStore((s) => s.message);
  const tone = useSnackbarStore((s) => s.tone);
  const duration = useSnackbarStore((s) => s.duration);
  const dismiss = useSnackbarStore((s) => s.dismiss);

  const palette = {
    info:    { bg: theme.colors.inverseSurface, fg: theme.colors.inverseOnSurface, icon: 'information-outline' as const },
    success: { bg: theme.colors.primary,        fg: theme.colors.onPrimary,        icon: 'check-circle-outline' as const },
    error:   { bg: theme.colors.error,          fg: theme.colors.onError,          icon: 'alert-circle-outline' as const },
  }[tone];

  return (
    <Snackbar
      visible={visible}
      onDismiss={dismiss}
      duration={duration}
      style={[styles.snack, { backgroundColor: palette.bg }]}
      icon={() => (
        <MaterialCommunityIcons name={palette.icon} size={20} color={palette.fg} />
      )}
      onIconPress={dismiss}
      action={{
        label: 'Dismiss',
        textColor: palette.fg,
        onPress: dismiss,
      }}
      theme={{ colors: { onSurface: palette.fg, surface: palette.bg } }}
    >
      {message}
    </Snackbar>
  );
}

const styles = StyleSheet.create({
  snack: { borderRadius: 12, marginBottom: 24, marginHorizontal: 16 },
});
