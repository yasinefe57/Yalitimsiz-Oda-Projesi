import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Award, Clock, Flame, RotateCcw, Target } from 'lucide-react-native';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type { AnalyticsSummary } from '../../types/api';

interface FocusScoreRingCardProps {
  summary: AnalyticsSummary | null;
  loading: boolean;
}

const RING_SIZE = 138;
const STROKE_WIDTH = 12;
const CENTER = RING_SIZE / 2;
const RING_RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatMinutes(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} dk`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m > 0 ? `${h}s ${m}dk` : `${h} saat`;
}

function formatRecovery(seconds: number): string {
  if (!seconds || seconds <= 0) return '—';
  if (seconds < 60) return `${Math.round(seconds)} sn`;
  return `${(seconds / 60).toFixed(1)} dk`;
}

export const FocusScoreRingCard = React.memo(function FocusScoreRingCard({
  summary,
  loading,
}: FocusScoreRingCardProps) {
  const { palette } = useTheme();

  if (loading && !summary) {
    return (
      <GlassCard style={styles.card}>
        <View style={styles.headerRow}>
          <SkeletonLoader width={130} height={18} />
          <SkeletonLoader width={72} height={22} borderRadius={999} />
        </View>
        <View style={styles.ringRow}>
          <SkeletonLoader width={RING_SIZE} height={RING_SIZE} borderRadius={999} />
          <View style={styles.metricsCol}>
            <SkeletonLoader width="100%" height={48} borderRadius={RADIUS.md} />
            <SkeletonLoader width="100%" height={48} borderRadius={RADIUS.md} />
          </View>
        </View>
      </GlassCard>
    );
  }

  const score = Math.max(0, Math.min(100, Math.round(summary?.average_focus_score ?? 0)));
  const strokeDashoffset = CIRCUMFERENCE * (1 - score / 100);

  const ringColor =
    score >= 80
      ? palette.statusAvailable
      : score >= 60
        ? palette.accent
        : score >= 40
          ? palette.statusWarning
          : palette.statusFocus;

  const scoreLabel =
    score >= 80 ? 'Mükemmel' : score >= 60 ? 'İyi Odak' : score >= 40 ? 'Orta' : 'Geliştirilmeli';

  return (
    <GlassCard accentBorderColor={ringColor} style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Target size={18} color={ringColor} />
          <Text style={[styles.title, { color: palette.textPrimary }]}>Odak Skoru Özeti</Text>
        </View>
        <StatusBadge
          label={summary && summary.total_sessions > 0 ? scoreLabel : 'VERİ YOK'}
          tone={
            !summary || summary.total_sessions === 0
              ? 'neutral'
              : score >= 80
                ? 'available'
                : score >= 60
                  ? 'accent'
                  : score >= 40
                    ? 'warning'
                    : 'focus'
          }
          compact
        />
      </View>

      <View style={styles.ringRow}>
        <View style={styles.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE}>
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={RING_RADIUS}
              stroke={palette.surfaceElevated}
              strokeWidth={STROKE_WIDTH}
              fill="none"
            />
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={RING_RADIUS}
              stroke={ringColor}
              strokeWidth={STROKE_WIDTH}
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="none"
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={[styles.scoreValue, { color: palette.textPrimary }]}>{score}</Text>
            <Text style={[styles.scoreCaption, { color: palette.textMuted }]}>/ 100 puan</Text>
          </View>
        </View>

        <View style={styles.metricsCol}>
          <View
            style={[
              styles.metricTile,
              { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
            ]}
          >
            <Clock size={14} color={palette.accent} />
            <View style={styles.metricText}>
              <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                {formatMinutes(summary?.total_focus_minutes ?? 0)}
              </Text>
              <Text style={[styles.metricLabel, { color: palette.textMuted }]}>
                Toplam ({summary?.completed_sessions ?? 0} seans)
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.metricTile,
              { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
            ]}
          >
            <Award size={14} color={palette.statusAvailable} />
            <View style={styles.metricText}>
              <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                {Math.round(summary?.best_focus_score ?? 0)} puan
              </Text>
              <Text style={[styles.metricLabel, { color: palette.textMuted }]}>En iyi skor</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.footerRow}>
        <View
          style={[
            styles.miniStat,
            { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
          ]}
        >
          <Flame size={14} color={palette.statusWarning} />
          <Text style={[styles.miniStatLabel, { color: palette.textSecondary }]}>Seri:</Text>
          <Text style={[styles.miniStatVal, { color: palette.textPrimary }]}>
            {summary?.current_streak_days ?? 0} gün
          </Text>
        </View>

        <View
          style={[
            styles.miniStat,
            { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
          ]}
        >
          <RotateCcw size={14} color={palette.statusFocus} />
          <Text style={[styles.miniStatLabel, { color: palette.textSecondary }]}>Toparlanma:</Text>
          <Text style={[styles.miniStatVal, { color: palette.textPrimary }]}>
            {formatRecovery(summary?.recovery?.avg_recovery_seconds ?? 0)}
          </Text>
        </View>
      </View>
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
  ringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreValue: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  scoreCaption: {
    fontSize: 11,
    fontWeight: '600',
  },
  metricsCol: {
    flex: 1,
    gap: 10,
  },
  metricTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  metricText: {
    flex: 1,
    gap: 1,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  miniStat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  miniStatLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  miniStatVal: {
    fontSize: 12,
    fontWeight: '700',
  },
});
