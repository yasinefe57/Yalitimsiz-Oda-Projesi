import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BellRing, PieChart, Sun, Volume2 } from 'lucide-react-native';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type { InterruptionType } from '../../types/api';

interface InterruptionBreakdownCardProps {
  breakdown: Record<InterruptionType, number> | null;
  dominantSource: string | null;
  loading: boolean;
}

const SOURCE_META: Record<
  InterruptionType,
  { label: string; colorKey: 'statusFocus' | 'statusWarning' | 'accent' }
> = {
  knock: { label: 'Kapı Tıklaması', colorKey: 'statusFocus' },
  noise: { label: 'Ortam Gürültüsü', colorKey: 'statusWarning' },
  light: { label: 'Işık Değişimi', colorKey: 'accent' },
};

export const InterruptionBreakdownCard = React.memo(function InterruptionBreakdownCard({
  breakdown,
  dominantSource,
  loading,
}: InterruptionBreakdownCardProps) {
  const { palette } = useTheme();

  if (loading && !breakdown) {
    return (
      <GlassCard style={styles.card}>
        <SkeletonLoader width={170} height={18} />
        <SkeletonLoader width="100%" height={34} borderRadius={RADIUS.sm} />
        <SkeletonLoader width="100%" height={34} borderRadius={RADIUS.sm} />
        <SkeletonLoader width="100%" height={34} borderRadius={RADIUS.sm} />
      </GlassCard>
    );
  }

  const knockCount = breakdown?.knock ?? 0;
  const noiseCount = breakdown?.noise ?? 0;
  const lightCount = breakdown?.light ?? 0;
  const total = knockCount + noiseCount + lightCount;

  const rows: { type: InterruptionType; count: number; icon: React.ReactNode }[] = [
    {
      type: 'knock',
      count: knockCount,
      icon: <BellRing size={15} color={palette.statusFocus} />,
    },
    {
      type: 'noise',
      count: noiseCount,
      icon: <Volume2 size={15} color={palette.statusWarning} />,
    },
    {
      type: 'light',
      count: lightCount,
      icon: <Sun size={15} color={palette.accent} />,
    },
  ];

  const dominantLabel =
    dominantSource === 'knock'
      ? 'Baskın: Kapı'
      : dominantSource === 'noise'
        ? 'Baskın: Gürültü'
        : dominantSource === 'light'
          ? 'Baskın: Işık'
          : null;

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <PieChart size={18} color={palette.statusWarning} />
          <Text style={[styles.title, { color: palette.textPrimary }]}>
            Kesinti Kaynak Dağılımı
          </Text>
        </View>
        {dominantLabel ? <StatusBadge label={dominantLabel} tone="warning" compact /> : null}
      </View>

      {total === 0 ? (
        <EmptyState
          icon={<PieChart size={22} color={palette.statusAvailable} />}
          title="Kesinti Kaydı Yok"
          description="Seçilen dönem boyunca oda odak düzenini bozan bir kesinti kaydedilmedi."
        />
      ) : (
        <View style={styles.list}>
          {rows.map((row) => {
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
            const meta = SOURCE_META[row.type];
            const barColor = palette[meta.colorKey];

            return (
              <View key={row.type} style={styles.rowBlock}>
                <View style={styles.rowHeader}>
                  <View style={styles.rowLabelWrap}>
                    {row.icon}
                    <Text style={[styles.rowLabel, { color: palette.textPrimary }]}>
                      {meta.label}
                    </Text>
                  </View>
                  <Text style={[styles.rowValue, { color: palette.textSecondary }]}>
                    {row.count} ({pct}%)
                  </Text>
                </View>

                <View style={[styles.track, { backgroundColor: palette.surfaceElevated }]}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${Math.max(pct, row.count > 0 ? 4 : 0)}%`,
                        backgroundColor: barColor,
                      },
                    ]}
                  />
                </View>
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
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  list: {
    gap: 12,
  },
  rowBlock: {
    gap: 6,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  rowValue: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 8,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },
});
