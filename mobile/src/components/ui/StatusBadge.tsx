import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';

export type StatusTone = 'focus' | 'available' | 'warning' | 'accent' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  dot?: boolean;
  compact?: boolean;
}

export const StatusBadge = React.memo(function StatusBadge({
  label,
  tone = 'neutral',
  dot = true,
  compact = false,
}: StatusBadgeProps) {
  const { palette } = useTheme();

  const colorMap: Record<StatusTone, { bg: string; fg: string; border: string }> = {
    focus: {
      bg: palette.statusFocusSoft,
      fg: palette.statusFocus,
      border: palette.statusFocusGlow,
    },
    available: {
      bg: palette.statusAvailableSoft,
      fg: palette.statusAvailable,
      border: palette.statusAvailableGlow,
    },
    warning: {
      bg: palette.statusWarningSoft,
      fg: palette.statusWarning,
      border: palette.statusWarning,
    },
    accent: {
      bg: palette.accentSoft,
      fg: palette.accent,
      border: palette.accent,
    },
    neutral: {
      bg: palette.surfaceElevated,
      fg: palette.textSecondary,
      border: palette.borderGlass,
    },
  };

  const colors = colorMap[tone];

  return (
    <View
      style={[
        styles.badge,
        compact && styles.badgeCompact,
        { backgroundColor: colors.bg, borderColor: colors.border },
      ]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: colors.fg }]} /> : null}
      <Text style={[styles.label, compact && styles.labelCompact, { color: colors.fg }]}>
        {label}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: RADIUS.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 6,
  },
  badgeCompact: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: RADIUS.full,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  labelCompact: {
    fontSize: 11,
  },
});
