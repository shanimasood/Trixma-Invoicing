import { Chip, useTheme } from 'react-native-paper';
import type { InvoiceStatus } from '../api/invoices.api';

interface StatusChipProps {
  status: InvoiceStatus;
  compact?: boolean;
}

export function StatusChip({ status, compact = true }: StatusChipProps) {
  const theme = useTheme();

  // Each status maps to a (background, text) pair from the Paper theme so the
  // chip blends into both light and (future) dark themes.
  const palette: Record<InvoiceStatus, { bg: string; fg: string }> = {
    draft:     { bg: theme.colors.surfaceVariant,   fg: theme.colors.onSurfaceVariant },
    sent:      { bg: theme.colors.secondaryContainer, fg: theme.colors.onSecondaryContainer },
    viewed:    { bg: theme.colors.tertiaryContainer,  fg: theme.colors.onTertiaryContainer },
    paid:      { bg: theme.colors.primaryContainer,   fg: theme.colors.onPrimaryContainer },
    overdue:   { bg: theme.colors.errorContainer,     fg: theme.colors.onErrorContainer },
    cancelled: { bg: theme.colors.surfaceVariant,     fg: theme.colors.onSurfaceVariant },
  };

  const { bg, fg } = palette[status] ?? palette.draft;

  return (
    <Chip
      compact={compact}
      mode="flat"
      style={{ backgroundColor: bg }}
      textStyle={{ color: fg, fontSize: 11 }}
    >
      {status}
    </Chip>
  );
}
