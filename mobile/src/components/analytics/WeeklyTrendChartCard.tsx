import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { BarChart3 } from 'lucide-react-native';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type { TrendPeriod, TrendPoint } from '../../types/api';

interface WeeklyTrendChartCardProps {
  points: TrendPoint[];
  period: TrendPeriod;
  loading: boolean;
  onChangePeriod: (period: TrendPeriod) => void;
}

const CHART_WIDTH = 316;
const CHART_HEIGHT = 172;
const PADDING_TOP = 16;
const PADDING_BOTTOM = 28;
const PADDING_LEFT = 10;
const PADDING_RIGHT = 10;
const PLOT_HEIGHT = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;
const PLOT_WIDTH = CHART_WIDTH - PADDING_LEFT - PADDING_RIGHT;

function shortLabel(label: string): string {
  if (label.length <= 6) return label;
  return label.slice(-5);
}

export const WeeklyTrendChartCard = React.memo(function WeeklyTrendChartCard({
  points,
  period,
  loading,
  onChangePeriod,
}: WeeklyTrendChartCardProps) {
  const { palette } = useTheme();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const visiblePoints = useMemo(() => points.slice(-7), [points]);

  const activePoint =
    selectedIdx !== null && visiblePoints[selectedIdx]
      ? visiblePoints[selectedIdx]
      : visiblePoints.length > 0
        ? visiblePoints[visiblePoints.length - 1]
        : null;

  const { maxFocus, maxInterruptions } = useMemo(() => {
    let focusMax = 10;
    let intMax = 2;
    for (const pt of visiblePoints) {
      if (pt.total_focus_minutes > focusMax) focusMax = pt.total_focus_minutes;
      if (pt.interruption_count > intMax) intMax = pt.interruption_count;
    }
    return { maxFocus: focusMax, maxInterruptions: intMax };
  }, [visiblePoints]);

  const slotWidth = visiblePoints.length > 0 ? PLOT_WIDTH / visiblePoints.length : PLOT_WIDTH;
  const barWidth = Math.min(24, Math.max(12, slotWidth * 0.48));

  const linePoints = useMemo(() => {
    return visiblePoints
      .map((pt, idx) => {
        const cx = PADDING_LEFT + idx * slotWidth + slotWidth / 2;
        const ratio = maxInterruptions > 0 ? pt.interruption_count / maxInterruptions : 0;
        const cy = PADDING_TOP + PLOT_HEIGHT - ratio * (PLOT_HEIGHT - 14);
        return `${cx.toFixed(1)},${cy.toFixed(1)}`;
      })
      .join(' ');
  }, [maxInterruptions, slotWidth, visiblePoints]);

  if (loading && points.length === 0) {
    return (
      <GlassCard style={styles.card}>
        <View style={styles.headerRow}>
          <SkeletonLoader width={160} height={18} />
          <SkeletonLoader width={116} height={30} borderRadius={RADIUS.full} />
        </View>
        <SkeletonLoader width="100%" height={172} borderRadius={RADIUS.md} />
      </GlassCard>
    );
  }

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <BarChart3 size={18} color={palette.accent} />
          <Text style={[styles.title, { color: palette.textPrimary }]}>Odak & Kesinti Trendi</Text>
        </View>

        <View
          style={[
            styles.segmentWrap,
            { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
          ]}
        >
          {(['daily', 'weekly'] as const).map((item) => {
            const active = period === item;
            return (
              <Pressable
                key={item}
                onPress={() => {
                  if (period !== item) {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedIdx(null);
                    onChangePeriod(item);
                  }
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: palette.accent },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: active ? '#FFFFFF' : palette.textSecondary },
                  ]}
                >
                  {item === 'daily' ? 'Günlük' : 'Haftalık'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {visiblePoints.length === 0 ? (
        <EmptyState
          icon={<BarChart3 size={22} color={palette.textMuted} />}
          title="Trend Verisi Henüz Yok"
          description="Odak seansları tamamladıkça günlük ve haftalık trend grafiği burada oluşur."
        />
      ) : (
        <>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: palette.accent }]} />
              <Text style={[styles.legendText, { color: palette.textSecondary }]}>
                Odak Süresi (dk)
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: palette.statusFocus }]} />
              <Text style={[styles.legendText, { color: palette.textSecondary }]}>
                Kesinti Sayısı
              </Text>
            </View>
          </View>

          <View style={styles.chartWrap}>
            <Svg
              width="100%"
              height={CHART_HEIGHT}
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            >
              {[0, 0.5, 1].map((ratio) => {
                const y = PADDING_TOP + PLOT_HEIGHT * (1 - ratio);
                return (
                  <Line
                    key={ratio}
                    x1={PADDING_LEFT}
                    y1={y}
                    x2={CHART_WIDTH - PADDING_RIGHT}
                    y2={y}
                    stroke={palette.borderGlass}
                    strokeDasharray="3 4"
                    strokeWidth={1}
                  />
                );
              })}

              {visiblePoints.map((pt, idx) => {
                const cx = PADDING_LEFT + idx * slotWidth + slotWidth / 2;
                const focusRatio = maxFocus > 0 ? pt.total_focus_minutes / maxFocus : 0;
                const barH = Math.max(4, focusRatio * (PLOT_HEIGHT - 8));
                const barY = PADDING_TOP + PLOT_HEIGHT - barH;
                const isSelected = activePoint?.label === pt.label;

                return (
                  <React.Fragment key={`${pt.start_date}-${idx}`}>
                    <Rect
                      x={cx - barWidth / 2}
                      y={barY}
                      width={barWidth}
                      height={barH}
                      rx={6}
                      fill={isSelected ? palette.accent : palette.accentSoft}
                      stroke={palette.accent}
                      strokeWidth={isSelected ? 1.5 : 0.8}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedIdx(idx);
                      }}
                    />
                    <SvgText
                      x={cx}
                      y={CHART_HEIGHT - 8}
                      fontSize={10}
                      fontWeight={isSelected ? '700' : '500'}
                      fill={isSelected ? palette.textPrimary : palette.textMuted}
                      textAnchor="middle"
                    >
                      {shortLabel(pt.label)}
                    </SvgText>
                  </React.Fragment>
                );
              })}

              {visiblePoints.length > 1 ? (
                <Polyline
                  points={linePoints}
                  fill="none"
                  stroke={palette.statusFocus}
                  strokeWidth={2.2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : null}

              {visiblePoints.map((pt, idx) => {
                const cx = PADDING_LEFT + idx * slotWidth + slotWidth / 2;
                const intRatio = maxInterruptions > 0 ? pt.interruption_count / maxInterruptions : 0;
                const cy = PADDING_TOP + PLOT_HEIGHT - intRatio * (PLOT_HEIGHT - 14);
                const isSelected = activePoint?.label === pt.label;
                return (
                  <Circle
                    key={`dot-${pt.start_date}-${idx}`}
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 5 : 3.5}
                    fill={palette.statusFocus}
                    stroke={palette.bgCanvas}
                    strokeWidth={1.5}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setSelectedIdx(idx);
                    }}
                  />
                );
              })}
            </Svg>
          </View>

          {activePoint ? (
            <View
              style={[
                styles.detailStrip,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
              ]}
            >
              <Text style={[styles.detailLabel, { color: palette.textPrimary }]}>
                {activePoint.label}
              </Text>
              <Text style={[styles.detailMeta, { color: palette.textSecondary }]}>
                {Math.round(activePoint.total_focus_minutes)} dk odak · Skor:{' '}
                {Math.round(activePoint.average_focus_score)} · {activePoint.interruption_count}{' '}
                kesinti
              </Text>
            </View>
          ) : null}
        </>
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
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: RADIUS.full,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    minHeight: 28,
    justifyContent: 'center',
  },
  segmentLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  legendRow: {
    flexDirection: 'row',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: RADIUS.full,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  chartWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailStrip: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  detailMeta: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
});
