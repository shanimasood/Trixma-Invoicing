import { StyleSheet, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { Text, useTheme } from 'react-native-paper';

export interface BarChartDatum {
  label: string;
  value: number;
  // Optional sub-label rendered below the value (e.g. invoice count).
  caption?: string;
}

interface BarChartProps {
  data: BarChartDatum[];
  height?: number;
  // Currency symbol or unit shown after the max value label, optional.
  unit?: string;
  // If provided, renders the value above each bar formatted via this fn.
  formatValue?: (n: number) => string;
}

// Lightweight SVG bar chart using react-native-svg only — no chart libraries,
// no native deps beyond svg (already installed for the brand logo).
export function BarChart({ data, height = 180, formatValue }: BarChartProps) {
  const theme = useTheme();

  if (data.length === 0) {
    return (
      <Text variant="bodyMedium" style={styles.empty}>
        Not enough data yet.
      </Text>
    );
  }

  const maxValue = Math.max(...data.map((d) => d.value), 1);
  const barCount = data.length;
  const chartHeight = height - 40; // reserve room for x-axis labels
  const barAreaWidth = 100; // SVG viewBox is 100 wide; bars scale by viewBox
  const barGap = 1.2;
  const barWidth = (barAreaWidth - barGap * (barCount + 1)) / barCount;

  return (
    <View>
      <Svg
        viewBox={`0 0 ${barAreaWidth} ${height}`}
        width="100%"
        height={height}
        preserveAspectRatio="none"
      >
        {data.map((d, i) => {
          const h = (d.value / maxValue) * chartHeight;
          const x = barGap + i * (barWidth + barGap);
          const y = chartHeight - h;
          return (
            <Rect
              key={`bar-${i}`}
              x={x}
              y={y}
              width={barWidth}
              height={Math.max(h, 1)}
              rx={1}
              fill={theme.colors.primary}
            />
          );
        })}
      </Svg>

      {/* X-axis labels rendered as RN Text so they pick up the theme font.
          Placed right under the SVG, evenly spaced. */}
      <View style={styles.labelsRow}>
        {data.map((d, i) => (
          <View key={`lbl-${i}`} style={[styles.labelCell, { width: `${100 / barCount}%` }]}>
            <Text
              variant="labelSmall"
              numberOfLines={1}
              style={[styles.label, { color: theme.colors.onSurfaceVariant }]}
            >
              {d.label}
            </Text>
            {formatValue ? (
              <Text
                variant="labelSmall"
                numberOfLines={1}
                style={[styles.value, { color: theme.colors.onSurface }]}
              >
                {formatValue(d.value)}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { opacity: 0.6, paddingVertical: 24, textAlign: 'center' },
  labelsRow: { flexDirection: 'row', marginTop: 6 },
  labelCell: { alignItems: 'center', gap: 1 },
  label: { fontSize: 10 },
  value: { fontSize: 10, fontWeight: '600' },
});
