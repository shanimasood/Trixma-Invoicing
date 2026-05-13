import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, type ViewStyle, type StyleProp } from 'react-native';
import { useTheme } from 'react-native-paper';

import { heroGradient, softDarkGradient, softGradient } from '../theme/brand';
import { useThemeStore } from '../store/theme.store';

interface BrandGradientProps {
  // 'hero' = bold deep-blue → bright-blue → light-blue (used for primary CTAs).
  // 'soft' = subtle very-light-blue tint that adapts to light/dark surfaces.
  variant?: 'hero' | 'soft';
  style?: StyleProp<ViewStyle>;
  // Convenience: borderRadius without forcing full style
  radius?: number;
  children?: React.ReactNode;
}

// Diagonal direction picked to flow from top-left → bottom-right, matching
// the wordmark's natural reading direction.
const START = { x: 0, y: 0 };
const END = { x: 1, y: 1 };

export function BrandGradient({ variant = 'soft', style, radius, children }: BrandGradientProps) {
  const resolved = useThemeStore((s) => s.resolved);
  const theme = useTheme();

  const colors =
    variant === 'hero'
      ? heroGradient
      : resolved === 'dark'
      ? softDarkGradient
      : softGradient;

  return (
    <LinearGradient
      colors={colors as unknown as readonly [string, string, ...string[]]}
      start={START}
      end={END}
      style={[
        radius != null ? { borderRadius: radius, overflow: 'hidden' } : null,
        // Inherit a subtle tint from theme surface to soften the edges in dark
        // mode (otherwise the soft variant looks too cold against the bg).
        variant === 'soft' && resolved === 'dark'
          ? { backgroundColor: theme.colors.surface }
          : null,
        style,
      ]}
    >
      {children}
    </LinearGradient>
  );
}
