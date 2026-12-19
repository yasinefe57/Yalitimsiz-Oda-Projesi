import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '../lib/apiClient';
import type {
  AnalyticsSummary,
  FocusSession,
  HeatmapResponse,
  RecommendationsResponse,
  TrendPeriod,
  TrendsResponse,
} from '../types/api';

export interface AnalyticsState {
  summary: AnalyticsSummary | null;
  heatmap: HeatmapResponse | null;
  trends: TrendsResponse | null;
  recommendations: RecommendationsResponse | null;
  sessions: FocusSession[];
  isLoading: boolean;
  error: string | null;
}

export function useAnalyticsData(rangeDays: number, trendPeriod: TrendPeriod) {
  const [state, setState] = useState<AnalyticsState>({
    summary: null,
    heatmap: null,
    trends: null,
    recommendations: null,
    sessions: [],
    isLoading: true,
    error: null,
  });

  const requestSeqRef = useRef(0);
  const refreshTimerRef = useRef<number | null>(null);

  const loadAnalytics = useCallback(
    async (silent = false) => {
      const seq = ++requestSeqRef.current;
      if (!silent) {
        setState((prev) => ({ ...prev, isLoading: true, error: null }));
      }

      try {
        const [summary, heatmap, trends, recommendations, sessions] = await Promise.all([
          apiClient.getAnalyticsSummary(rangeDays),
          apiClient.getAnalyticsHeatmap(rangeDays),
          apiClient.getAnalyticsTrends(trendPeriod, rangeDays),
          apiClient.getAnalyticsRecommendations(rangeDays),
          apiClient.listSessions({ limit: 100 }),
        ]);

        if (seq !== requestSeqRef.current) return;

        setState({
          summary,
          heatmap,
          trends,
          recommendations,
          sessions,
          isLoading: false,
          error: null,
        });
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const message =
          err instanceof ApiError ? err.detail : 'Analitik verileri yüklenemedi.';
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: message,
        }));
      }
    },
    [rangeDays, trendPeriod],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAnalytics(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAnalytics]);

  const scheduleRefresh = useCallback(
    (delayMs = 450) => {
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = window.setTimeout(() => {
        refreshTimerRef.current = null;
        void loadAnalytics(true);
      }, delayMs);
    },
    [loadAnalytics],
  );

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  return {
    ...state,
    refreshAnalytics: loadAnalytics,
    scheduleRefresh,
  };
}
