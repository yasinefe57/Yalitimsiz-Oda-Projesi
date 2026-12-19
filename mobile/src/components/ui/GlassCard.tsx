import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  className?: string;
  elevated?: boolean;
  accentBorderColor?: string;
}

export const GlassCard = React.memo(function GlassCard({
  children,
  style,
  className,
  elevated = false,
  accentBorderColor,
}: GlassCardProps) {
  const { palette, isDark } = useTheme();

  return (
    <View
      className={className}
      style={[
        styles.card,
        {
          backgroundColor: elevated ? palette.surfaceElevated : palette.surfaceGlass,
          borderColor: accentBorderColor ?? palette.borderGlass,
          shadowColor: isDark ? '#000000' : '#0F172A',
          shadowOpacity: isDark ? 0.38 : 0.08,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
    elevation: 4,
  },
});
