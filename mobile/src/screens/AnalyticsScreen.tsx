import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { RefreshCw, Settings, WifiOff } from 'lucide-react-native';
import { FocusScoreRingCard } from '../components/analytics/FocusScoreRingCard';
import { InterruptionBreakdownCard } from '../components/analytics/InterruptionBreakdownCard';
import { SmartRecommendationsCard } from '../components/analytics/SmartRecommendationsCard';
import { WeeklyTrendChartCard } from '../components/analytics/WeeklyTrendChartCard';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { useServerConfig } from '../context/ServerConfigContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/apiClient';
import { RADIUS } from '../theme/tokens';
import type {
  AnalyticsSummary,
  RecommendationsResponse,
  TrendPeriod,
  TrendsResponse,
} from '../types/api';

const RANGE_OPTIONS = [
  { label: '7 Gün', days: 7 },
  { label: '14 Gün', days: 14 },
  { label: '30 Gün', days: 30 },
] as const;

interface AnalyticsScreenProps {
  onOpenSettings: () => void;
}

export const AnalyticsScreen = React.memo(function AnalyticsScreen({
  onOpenSettings,
}: AnalyticsScreenProps) {
  const { palette } = useTheme();
  const { isHydrated, apiClient } = useServerConfig();
  const { showToast } = useToast();

  const [days, setDays] = useState<number>(14);
  const [period, setPeriod] = useState<TrendPeriod>('daily');

  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [trends, setTrends] = useState<TrendsResponse | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationsResponse | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadAnalytics = useCallback(
    async (targetDays: number, targetPeriod: TrendPeriod, silent = false) => {
      const seq = ++requestSeqRef.current;
      if (!silent) {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const trendDays = targetPeriod === 'weekly' ? Math.max(28, targetDays) : targetDays;
        const [summaryData, trendsData, recsData] = await Promise.all([
          apiClient.getAnalyticsSummary(targetDays),
          apiClient.getAnalyticsTrends(targetPeriod, trendDays),
          apiClient.getAnalyticsRecommendations(targetDays),
        ]);

        if (!isMountedRef.current || seq !== requestSeqRef.current) return;
        setSummary(summaryData);
        setTrends(trendsData);
        setRecommendations(recsData);
      } catch (err) {
        if (!isMountedRef.current || seq !== requestSeqRef.current) return;
        const message =
          err instanceof ApiError
            ? err.detail
            : err instanceof Error
              ? err.message
              : 'Analitik verileri alınamadı.';
        setErrorMessage(message);
        if (!silent) {
          showToast({
            title: 'Analitik Yüklenemedi',
            message,
            variant: 'error',
          });
        }
      } finally {
        if (isMountedRef.current && seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [apiClient, showToast],
  );

  useEffect(() => {
    if (!isHydrated) return;
    void loadAnalytics(days, period, false);
  }, [days, isHydrated, loadAnalytics, period]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    void loadAnalytics(days, period, true);
  }, [days, loadAnalytics, period]);

  const handleRangeChange = useCallback((nextDays: number) => {
    Haptics.selectionAsync().catch(() => {});
    setDays(nextDays);
  }, []);

  const handlePeriodChange = useCallback((nextPeriod: TrendPeriod) => {
    setPeriod(nextPeriod);
  }, []);

  const hasData = Boolean(summary || trends || recommendations);

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={palette.accent}
        />
      }
    >
      <View style={styles.headerBlock}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.heading, { color: palette.textPrimary }]}>Odak Analitiği</Text>
            <Text style={[styles.subheading, { color: palette.textSecondary }]}>
              Skor halkası, kesinti eğilimleri ve akıllı içgörüler
            </Text>
          </View>
        </View>

        <View style={styles.rangeRow}>
          {RANGE_OPTIONS.map((opt) => {
            const active = days === opt.days;
            return (
              <Pressable
                key={opt.days}
                onPress={() => handleRangeChange(opt.days)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.rangeChip,
                  {
                    backgroundColor: active ? palette.accentSoft : palette.surfaceElevated,
                    borderColor: active ? palette.accent : palette.borderGlass,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.rangeLabel,
                    { color: active ? palette.accent : palette.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {errorMessage && hasData ? (
        <GlassCard accentBorderColor={palette.statusWarning} style={styles.errorBanner}>
          <View style={styles.errorRow}>
            <WifiOff size={16} color={palette.statusWarning} />
            <Text style={[styles.errorText, { color: palette.textSecondary }]} numberOfLines={2}>
              {errorMessage}
            </Text>
          </View>
          <Pressable
            onPress={handleRefresh}
            accessibilityRole="button"
            style={[
              styles.retryBtn,
              { backgroundColor: palette.accentSoft, borderColor: palette.accent },
            ]}
          >
            <RefreshCw size={13} color={palette.accent} />
            <Text style={[styles.retryText, { color: palette.accent }]}>Tekrar Dene</Text>
          </Pressable>
        </GlassCard>
      ) : null}

      {!loading && errorMessage && !hasData ? (
        <GlassCard>
          <EmptyState
            icon={<WifiOff size={24} color={palette.statusFocus} />}
            title="Analitik Sunucusuna Ulaşılamıyor"
            description={errorMessage}
            actionLabel="Sunucu Ayarlarını Aç"
            onAction={onOpenSettings}
          />
          <View style={styles.offlineActions}>
            <Pressable
              onPress={handleRefresh}
              accessibilityRole="button"
              style={[
                styles.offlineBtn,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
              ]}
            >
              <RefreshCw size={14} color={palette.textSecondary} />
              <Text style={[styles.offlineBtnText, { color: palette.textSecondary }]}>Yenile</Text>
            </Pressable>
            <Pressable
              onPress={onOpenSettings}
              accessibilityRole="button"
              style={[
                styles.offlineBtn,
                { backgroundColor: palette.accentSoft, borderColor: palette.accent },
              ]}
            >
              <Settings size={14} color={palette.accent} />
              <Text style={[styles.offlineBtnText, { color: palette.accent }]}>Ayarlar</Text>
            </Pressable>
          </View>
        </GlassCard>
      ) : (
        <>
          <FocusScoreRingCard summary={summary} loading={loading} />

          <WeeklyTrendChartCard
            points={trends?.points ?? []}
            period={period}
            loading={loading}
            onChangePeriod={handlePeriodChange}
          />

          <InterruptionBreakdownCard
            breakdown={
              recommendations?.interruption_breakdown ?? summary?.interruptions_by_type ?? null
            }
            dominantSource={recommendations?.dominant_interruption_source ?? null}
            loading={loading}
          />

          <SmartRecommendationsCard data={recommendations} loading={loading} />
        </>
      )}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  headerBlock: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 13,
    marginTop: 2,
  },
  rangeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rangeChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingVertical: 9,
    minHeight: 40,
  },
  rangeLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  errorBanner: {
    gap: 10,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: {
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
  retryBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 36,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
  },
  offlineActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
  },
  offlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
  },
  offlineBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
