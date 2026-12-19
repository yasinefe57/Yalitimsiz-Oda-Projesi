import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, Clock, RefreshCw, Sparkles, Volume2 } from 'lucide-react-native';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge, type StatusTone } from '../ui/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type {
  RecommendationCategory,
  RecommendationPriority,
  RecommendationsResponse,
} from '../../types/api';

interface SmartRecommendationsCardProps {
  data: RecommendationsResponse | null;
  loading: boolean;
}

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

function getPriorityTone(priority: RecommendationPriority): { label: string; tone: StatusTone } {
  switch (priority) {
    case 'high':
      return { label: 'YÜKSEK', tone: 'focus' };
    case 'medium':
      return { label: 'ORTA', tone: 'warning' };
    default:
      return { label: 'DÜŞÜK', tone: 'available' };
  }
}

export const SmartRecommendationsCard = React.memo(function SmartRecommendationsCard({
  data,
  loading,
}: SmartRecommendationsCardProps) {
  const { palette } = useTheme();

  if (loading && !data) {
    return (
      <GlassCard style={styles.card}>
        <SkeletonLoader width={150} height={18} />
        <SkeletonLoader width="100%" height={76} borderRadius={RADIUS.md} />
        <SkeletonLoader width="100%" height={76} borderRadius={RADIUS.md} />
      </GlassCard>
    );
  }

  const recommendations = data?.recommendations ?? [];
  const bestHour = data?.best_focus_hours?.[0] ?? null;
  const worstHour = data?.worst_interruption_hours?.[0] ?? null;

  const renderCategoryIcon = (category: RecommendationCategory) => {
    switch (category) {
      case 'schedule':
        return <Clock size={16} color={palette.accent} />;
      case 'environment':
        return <Volume2 size={16} color={palette.statusWarning} />;
      case 'recovery':
        return <RefreshCw size={16} color={palette.statusFocus} />;
      default:
        return <Sparkles size={16} color={palette.statusAvailable} />;
    }
  };

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Sparkles size={18} color={palette.accent} />
          <Text style={[styles.title, { color: palette.textPrimary }]}>Akıllı Öneriler</Text>
        </View>
        {recommendations.length > 0 ? (
          <StatusBadge label={`${recommendations.length} öneri`} tone="accent" dot={false} compact />
        ) : null}
      </View>

      {bestHour || worstHour ? (
        <View style={styles.hourChipsRow}>
          {bestHour ? (
            <View
              style={[
                styles.hourChip,
                { backgroundColor: palette.statusAvailableSoft, borderColor: palette.statusAvailable },
              ]}
            >
              <Clock size={13} color={palette.statusAvailable} />
              <Text style={[styles.hourChipText, { color: palette.statusAvailable }]}>
                En Verimli: {formatHour(bestHour.hour)}
              </Text>
            </View>
          ) : null}
          {worstHour ? (
            <View
              style={[
                styles.hourChip,
                { backgroundColor: palette.statusFocusSoft, borderColor: palette.statusFocus },
              ]}
            >
              <AlertTriangle size={13} color={palette.statusFocus} />
              <Text style={[styles.hourChipText, { color: palette.statusFocus }]}>
                Yoğun Kesinti: {formatHour(worstHour.hour)}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {recommendations.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={22} color={palette.textMuted} />}
          title="Kişiselleştirilmiş Öneri Hazırlanıyor"
          description="Birkaç odak seansı tamamladığınızda en verimli saatler ve kesinti önleme önerileri burada listelenir."
        />
      ) : (
        <View style={styles.list}>
          {recommendations.map((item, idx) => {
            const badge = getPriorityTone(item.priority);
            return (
              <View
                key={`${item.category}-${item.title}-${idx}`}
                style={[
                  styles.recItem,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
                ]}
              >
                <View style={styles.recHeader}>
                  <View style={styles.recTitleRow}>
                    {renderCategoryIcon(item.category)}
                    <Text style={[styles.recTitle, { color: palette.textPrimary }]}>
                      {item.title}
                    </Text>
                  </View>
                  <StatusBadge label={badge.label} tone={badge.tone} dot={false} compact />
                </View>

                <Text style={[styles.recDesc, { color: palette.textSecondary }]}>
                  {item.description}
                </Text>

                {item.metric_hint ? (
                  <Text style={[styles.metricHint, { color: palette.accent }]}>
                    {item.metric_hint}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </GlassCard>
  );
});

const styles = StyleSheet.create({
  card: {
    gap: 12,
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
  hourChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  hourChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  hourChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  list: {
    gap: 10,
  },
  recItem: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 6,
  },
  recHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  recTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  recTitle: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  recDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
  metricHint: {
    fontSize: 11,
    fontWeight: '700',
  },
});
