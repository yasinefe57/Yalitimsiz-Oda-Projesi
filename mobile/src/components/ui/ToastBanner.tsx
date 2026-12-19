import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useToastState, type ToastVariant } from '../../context/ToastContext';
import { RADIUS } from '../../theme/tokens';

export const ToastBanner = React.memo(function ToastBanner() {
  const { toasts, dismissToast } = useToastState();
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();

  if (toasts.length === 0) {
    return null;
  }

  const getColors = (variant: ToastVariant) => {
    switch (variant) {
      case 'success':
        return {
          accent: palette.statusAvailable,
          bg: palette.surfaceGlass,
          icon: <CheckCircle2 size={18} color={palette.statusAvailable} />,
        };
      case 'error':
        return {
          accent: palette.statusFocus,
          bg: palette.surfaceGlass,
          icon: <XCircle size={18} color={palette.statusFocus} />,
        };
      case 'warning':
        return {
          accent: palette.statusWarning,
          bg: palette.surfaceGlass,
          icon: <AlertTriangle size={18} color={palette.statusWarning} />,
        };
      default:
        return {
          accent: palette.accent,
          bg: palette.surfaceGlass,
          icon: <Info size={18} color={palette.accent} />,
        };
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { top: Math.max(insets.top + 8, 16) }]}
    >
      {toasts.map((toast) => {
        const visual = getColors(toast.variant);
        return (
          <View
            key={toast.id}
            style={[
              styles.toast,
              {
                backgroundColor: visual.bg,
                borderColor: visual.accent,
              },
            ]}
          >
            <View style={styles.iconWrap}>{visual.icon}</View>
            <View style={styles.textWrap}>
              <Text style={[styles.title, { color: palette.textPrimary }]} numberOfLines={1}>
                {toast.title}
              </Text>
              {toast.message ? (
                <Text style={[styles.message, { color: palette.textSecondary }]} numberOfLines={2}>
                  {toast.message}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => dismissToast(toast.id)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Bildirimi kapat"
            >
              <X size={16} color={palette.textMuted} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 100,
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  iconWrap: {
    marginTop: 1,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  message: {
    fontSize: 12,
    lineHeight: 16,
  },
});
