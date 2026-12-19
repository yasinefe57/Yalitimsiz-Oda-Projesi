import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Flame, Play, Square, Timer } from 'lucide-react-native';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type { FocusSession } from '../../types/api';

const DURATION_PRESETS = [25, 45, 60] as const;

interface SessionTimerCardProps {
  activeSession: FocusSession | null;
  loading: boolean;
  mutating: boolean;
  disabled?: boolean;
  onStartSession: (targetMinutes: number) => void;
  onStopSession: (sessionId: number) => void;
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${String(hours).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const SessionTimerCard = React.memo(function SessionTimerCard({
  activeSession,
  loading,
  mutating,
  disabled = false,
  onStartSession,
  onStopSession,
}: SessionTimerCardProps) {
  const { palette } = useTheme();
  const [selectedMinutes, setSelectedMinutes] = useState<number>(25);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!activeSession?.is_active) {
      return;
    }
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      clearInterval(interval);
    };
  }, [activeSession?.id, activeSession?.is_active]);

  if (loading && !activeSession) {
    return (
      <GlassCard style={styles.card}>
        <SkeletonLoader width={140} height={18} />
        <SkeletonLoader width={170} height={42} />
        <SkeletonLoader width="100%" height={46} borderRadius={RADIUS.md} />
      </GlassCard>
    );
  }

  const startedAtMs = activeSession ? new Date(activeSession.started_at).getTime() : 0;
  const elapsedSeconds = activeSession
    ? Math.max(0, Math.floor((nowMs - startedAtMs) / 1000))
    : 0;
  const targetSeconds = (activeSession?.target_duration_minutes ?? selectedMinutes) * 60;
  const remainingSeconds = Math.max(0, targetSeconds - elapsedSeconds);
  const progressRatio = targetSeconds > 0 ? Math.min(1, elapsedSeconds / targetSeconds) : 0;

  const handleStart = () => {
    if (disabled || mutating) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onStartSession(selectedMinutes);
  };

  const handleStop = () => {
    if (!activeSession || disabled || mutating) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onStopSession(activeSession.id);
  };

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Timer size={18} color={palette.accent} />
          <Text style={[styles.title, { color: palette.textPrimary }]}>Canlı Seans Sayacı</Text>
        </View>
        {activeSession ? (
          <StatusBadge
            label={`${activeSession.interruption_count} kesinti`}
            tone={activeSession.interruption_count > 0 ? 'warning' : 'available'}
            compact
          />
        ) : (
          <StatusBadge label="HAZIR" tone="neutral" compact />
        )}
      </View>

      {activeSession ? (
        <>
          <View style={styles.timerDisplay}>
            <Text style={[styles.timerDigits, { color: palette.textPrimary }]}>
              {formatDuration(remainingSeconds)}
            </Text>
            <Text style={[styles.timerSub, { color: palette.textSecondary }]}>
              Geçen: {formatDuration(elapsedSeconds)} / Hedef:{' '}
              {activeSession.target_duration_minutes} dk
            </Text>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: palette.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(progressRatio * 100)}%`,
                  backgroundColor: palette.statusFocus,
                },
              ]}
            />
          </View>

          <Pressable
            onPress={handleStop}
            disabled={disabled || mutating}
            style={({ pressed }) => [
              styles.actionButton,
              {
                backgroundColor: palette.statusFocusSoft,
                borderColor: palette.statusFocus,
                borderWidth: 1,
                opacity: pressed || disabled || mutating ? 0.72 : 1,
              },
            ]}
          >
            {mutating ? (
              <ActivityIndicator size="small" color={palette.statusFocus} />
            ) : (
              <Square size={16} color={palette.statusFocus} fill={palette.statusFocus} />
            )}
            <Text style={[styles.actionText, { color: palette.statusFocus }]}>
              {mutating ? 'Durduruluyor...' : 'Seansı Bitir'}
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <View style={styles.timerDisplay}>
            <Text style={[styles.timerDigits, { color: palette.textPrimary }]}>
              {formatDuration(selectedMinutes * 60)}
            </Text>
            <Text style={[styles.timerSub, { color: palette.textSecondary }]}>
              Hedef odak süresini seçip seansı başlatın
            </Text>
          </View>

          <View style={styles.presetRow}>
            {DURATION_PRESETS.map((minutes) => {
              const selected = selectedMinutes === minutes;
              return (
                <Pressable
                  key={minutes}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedMinutes(minutes);
                  }}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: selected ? palette.accentSoft : palette.surfaceElevated,
                      borderColor: selected ? palette.accent : palette.borderGlass,
                    },
                  ]}
                >
                  <Flame size={13} color={selected ? palette.accent : palette.textMuted} />
                  <Text
                    style={[
                      styles.presetLabel,
                      { color: selected ? palette.accent : palette.textSecondary },
                    ]}
                  >
                    {minutes} dk
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={handleStart}
            disabled={disabled || mutating}
            style={({ pressed }) => [
              styles.actionButton,
              {
                backgroundColor: palette.accent,
                opacity: pressed || disabled || mutating ? 0.75 : 1,
              },
            ]}
          >
            {mutating ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Play size={16} color="#FFFFFF" fill="#FFFFFF" />
            )}
            <Text style={[styles.actionText, { color: '#FFFFFF' }]}>
              {mutating ? 'Başlatılıyor...' : 'Odak Seansını Başlat'}
            </Text>
          </Pressable>
        </>
      )}
    </GlassCard>
  );
});

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  timerDisplay: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  timerDigits: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
  },
  timerSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  progressTrack: {
    height: 8,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 10,
  },
  presetChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  presetLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
  },
  actionText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
