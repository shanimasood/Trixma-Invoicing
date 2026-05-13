import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { MD3Theme } from 'react-native-paper';

// Centralised header + content theming for every Stack in the app. Without
// this, react-navigation's native-stack draws white headers and white screen
// bodies under dark mode, which looks broken.
export function themedStackOptions(theme: MD3Theme): NativeStackNavigationOptions {
  return {
    headerShown: true,
    headerStyle: { backgroundColor: theme.colors.surface },
    headerTintColor: theme.colors.onSurface,
    headerTitleStyle: { color: theme.colors.onSurface, fontWeight: '700' },
    headerShadowVisible: false,
    contentStyle: { backgroundColor: theme.colors.background },
  };
}
