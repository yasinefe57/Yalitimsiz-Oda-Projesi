import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BellRing, Calendar, ChevronRight, Clock, ShieldCheck } from 'lucide-react-native';
import { GlassCard } from '../ui/GlassCard';
import { StatusBadge, type StatusTone } from '../ui/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type { FocusSession } from '../../types/api';

interface SessionHistoryItemProps {
  session: FocusSession;
  onPress: (session: FocusSession) => void;
}

function getDurationMinutes(session: FocusSession): number {
  const startMs = new Date(session.started_at).getTime();
  const endMs = session.ended_at ? new Date(session.ended_at).getTime() : Date.now();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return session.target_duration_minutes;
  return Math.max(1, Math.round((endMs - startMs) / 60000));
}

function formatDateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getScoreBadge(session: FocusSession): { label: string; tone: StatusTone } {
  if (session.is_active) {
    return { label: 'AKTİF', tone: 'focus' };
  }
  const score = Math.round(session.focus_score ?? 0);
  if (score >= 80) return { label: `${score} puan`, tone: 'available' };
  if (score >= 60) return { label: `${score} puan`, tone: 'accent' };
  if (score >= 40) return { label: `${score} puan`, tone: 'warning' };
  return { label: `${score} puan`, tone: 'focus' };
}

export const SessionHistoryItem = React.memo(function SessionHistoryItem({
  session,
  onPress,
}: SessionHistoryItemProps) {
  const { palette } = useTheme();
  const actualMinutes = getDurationMinutes(session);
  const badge = getScoreBadge(session);
  const isClean = session.interruption_count === 0;

  return (
    <Pressable
      onPress={() => onPress(session)}
      accessibilityRole="button"
      accessibilityLabel={`Seans ${session.id}, ${actualMinutes} dakika, ${session.interruption_count} kesinti`}
      style={({ pressed }) => [styles.pressable, { opacity: pressed ? 0.78 : 1 }]}
    >
      <GlassCard
        accentBorderColor={session.is_active ? palette.statusFocus : undefined}
        style={styles.card}
      >
        <View style={styles.topRow}>
          <View style={styles.dateRow}>
            <Calendar size={14} color={palette.accent} />
            <Text style={[styles.dateText, { color: palette.textPrimary }]}>
              {formatDateLabel(session.started_at)}
            </Text>
          </View>
          <StatusBadge label={badge.label} tone={badge.tone} compact />
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaChip}>
            <Clock size={13} color={palette.textSecondary} />
            <Text style={[styles.metaText, { color: palette.textSecondary }]}>
              {actualMinutes} / {session.target_duration_minutes} dk
            </Text>
          </View>

          <View style={styles.metaChip}>
            {isClean ? (
              <ShieldCheck size={13} color={palette.statusAvailable} />
            ) : (
              <BellRing size={13} color={palette.statusWarning} />
            )}
            <Text
              style={[
                styles.metaText,
                { color: isClean ? palette.statusAvailable : palette.textSecondary },
              ]}
            >
              {isClean ? 'Kesintisiz' : `${session.interruption_count} kesinti`}
            </Text>
          </View>

          <View style={styles.spacer} />
          <ChevronRight size={16} color={palette.textMuted} />
        </View>

        {session.notes ? (
          <Text
            style={[
              styles.notesText,
              { color: palette.textMuted, borderTopColor: palette.borderGlass },
            ]}
            numberOfLines={1}
          >
            {session.notes}
          </Text>
        ) : null}
      </GlassCard>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressable: {
    marginBottom: 12,
  },
  card: {
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  spacer: {
    flex: 1,
  },
  notesText: {
    fontSize: 12,
    borderTopWidth: 1,
    paddingTop: 8,
    borderRadius: RADIUS.sm,
  },
});
