import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DoorClosed, DoorOpen, Power } from 'lucide-react-native';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type { RoomMode, RoomState } from '../../types/api';

interface LedModeToggleCardProps {
  roomState: RoomState | null;
  loading: boolean;
  toggling: boolean;
  disabled?: boolean;
  onToggleMode: (nextMode: RoomMode) => void;
}

export const LedModeToggleCard = React.memo(function LedModeToggleCard({
  roomState,
  loading,
  toggling,
  disabled = false,
  onToggleMode,
}: LedModeToggleCardProps) {
  const { palette } = useTheme();
  const isFocus = roomState?.status === 'FOCUS';

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.14,
            duration: 1300,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1300,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(pulseOpacity, {
            toValue: 0.08,
            duration: 1300,
            useNativeDriver: true,
          }),
          Animated.timing(pulseOpacity, {
            toValue: 0.35,
            duration: 1300,
            useNativeDriver: true,
          }),
        ]),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [pulseAnim, pulseOpacity]);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 24,
      bounciness: 6,
    }).start();
  };

  const handlePress = () => {
    if (disabled || toggling) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const nextMode: RoomMode = isFocus ? 'AVAILABLE' : 'FOCUS';
    onToggleMode(nextMode);
  };

  if (loading && !roomState) {
    return (
      <GlassCard style={styles.card}>
        <View style={styles.topRow}>
          <SkeletonLoader width={110} height={22} borderRadius={999} />
          <SkeletonLoader width={72} height={16} />
        </View>
        <View style={styles.skeletonCenter}>
          <SkeletonLoader width={156} height={156} borderRadius={999} />
          <SkeletonLoader width={190} height={20} style={styles.mt12} />
        </View>
      </GlassCard>
    );
  }

  const activeColor = isFocus ? palette.statusFocus : palette.statusAvailable;
  const activeSoft = isFocus ? palette.statusFocusSoft : palette.statusAvailableSoft;
  const activeGlow = isFocus ? palette.statusFocusGlow : palette.statusAvailableGlow;

  return (
    <GlassCard accentBorderColor={activeGlow} style={styles.card}>
      <View style={styles.topRow}>
        <StatusBadge
          label={isFocus ? 'ODAK MODU · KIRMIZI LED' : 'MÜSAİT · YEŞİL LED'}
          tone={isFocus ? 'focus' : 'available'}
        />
        <Text style={[styles.caption, { color: palette.textMuted }]}>
          {roomState?.updated_at
            ? new Date(roomState.updated_at).toLocaleTimeString('tr-TR', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : '—'}
        </Text>
      </View>

      <View style={styles.centerZone}>
        <View style={styles.auraContainer}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.auraRing,
              {
                backgroundColor: activeColor,
                opacity: pulseOpacity,
                transform: [{ scale: pulseAnim }],
              },
            ]}
          />
          <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
            <Pressable
              onPress={handlePress}
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              disabled={disabled || toggling}
              accessibilityRole="button"
              accessibilityLabel={
                isFocus ? 'Müsait moduna geç' : 'Odak modunu etkinleştir'
              }
              style={[
                styles.heroButton,
                {
                  backgroundColor: activeSoft,
                  borderColor: activeColor,
                  shadowColor: activeColor,
                  opacity: disabled ? 0.55 : 1,
                },
              ]}
            >
              {toggling ? (
                <ActivityIndicator size="large" color={activeColor} />
              ) : isFocus ? (
                <DoorClosed size={44} color={activeColor} strokeWidth={2.2} />
              ) : (
                <DoorOpen size={44} color={activeColor} strokeWidth={2.2} />
              )}

              <Text style={[styles.heroStatus, { color: activeColor }]}>
                {isFocus ? 'ODAK MODU' : 'MÜSAİT'}
              </Text>

              <View style={styles.tapHintRow}>
                <Power size={12} color={palette.textSecondary} />
                <Text style={[styles.tapHint, { color: palette.textSecondary }]}>
                  {isFocus ? 'Müsait yapmak için dokun' : 'Odak başlatmak için dokun'}
                </Text>
              </View>
            </Pressable>
          </Animated.View>
        </View>

        <Text style={[styles.helperText, { color: palette.textSecondary }]}>
          {isFocus
            ? 'Kapı dışı LED KIRMIZI yanıyor. Rahatsız edilmeme uyarısı aktif.'
            : 'Kapı dışı LED YEŞİL yanıyor. Oda şu an müsait olarak görünüyor.'}
        </Text>
      </View>
    </GlassCard>
  );
});

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  caption: {
    fontSize: 12,
    fontWeight: '600',
  },
  skeletonCenter: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  mt12: {
    marginTop: 12,
  },
  centerZone: {
    alignItems: 'center',
    gap: 14,
    paddingVertical: 6,
  },
  auraContainer: {
    width: 196,
    height: 196,
    alignItems: 'center',
    justifyContent: 'center',
  },
  auraRing: {
    position: 'absolute',
    width: 184,
    height: 184,
    borderRadius: RADIUS.full,
  },
  heroButton: {
    width: 172,
    height: 172,
    borderRadius: RADIUS.full,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 6,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 22,
    elevation: 10,
  },
  heroStatus: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  tapHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tapHint: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  helperText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 300,
  },
});
