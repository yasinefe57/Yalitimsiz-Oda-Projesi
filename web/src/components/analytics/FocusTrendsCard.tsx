import { memo, useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TrendPeriod, TrendsResponse } from '../../types/api';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonBlock } from '../ui/SkeletonLoader';

export interface FocusTrendsCardProps {
  trends: TrendsResponse | null;
  period: TrendPeriod;
  isLoading: boolean;
  onPeriodChange: (period: TrendPeriod) => void;
}

export const FocusTrendsCard = memo(function FocusTrendsCard({
  trends,
  period,
  isLoading,
  onPeriodChange,
}: FocusTrendsCardProps) {
  const chartData = useMemo(() => {
    if (!trends) return [];
    return trends.points.map((pt) => ({
      ...pt,
      shortLabel: pt.label.length > 10 ? pt.label.slice(5) : pt.label,
      roundedScore: Math.round(pt.average_focus_score),
    }));
  }, [trends]);

  const hasActivity = useMemo(
    () => chartData.some((pt) => pt.session_count > 0 || pt.interruption_count > 0),
    [chartData],
  );

  return (
    <GlassCard className="flex h-full flex-col">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <BarChart3 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Odak Skoru &amp; Kesinti Trendi
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {period === 'daily' ? 'Günlük' : 'Haftalık'} odak puanı ve kesinti dağılımı
            </p>
          </div>
        </div>

        <div
          className="inline-flex rounded-xl p-1"
          style={{
            backgroundColor: 'var(--surface-elevated)',
            border: '1px solid var(--border-glass)',
          }}
        >
          {(['daily', 'weekly'] as const).map((option) => {
            const active = period === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => onPeriodChange(option)}
                className="rounded-lg px-3 py-1 text-xs font-semibold transition-all"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {option === 'daily' ? 'Günlük' : 'Haftalık'}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading && !trends ? (
        <SkeletonBlock className="h-[280px] w-full" />
      ) : !hasActivity ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="Trend grafiği için veri bekleniyor"
          description="Odak seansları tamamlandıkça veya kesintiler oluştukça günlük/haftalık odak trendi burada çizilecek."
          className="flex-1"
        />
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="focusScoreFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--status-available)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--status-available)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  yAxisId="score"
                  domain={[0, 100]}
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  yAxisId="count"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--chart-tooltip-bg)',
                    border: '1px solid var(--border-glass-strong)',
                    borderRadius: '12px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                  labelStyle={{ color: 'var(--text-secondary)', marginBottom: '4px' }}
                />
                <Bar
                  yAxisId="count"
                  dataKey="knock_count"
                  name="Kapı Tıklaması"
                  stackId="interruptions"
                  fill="var(--status-focus)"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  yAxisId="count"
                  dataKey="light_count"
                  name="Işık Değişimi"
                  stackId="interruptions"
                  fill="var(--status-warning)"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  yAxisId="count"
                  dataKey="noise_count"
                  name="Gürültü"
                  stackId="interruptions"
                  fill="var(--accent)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
                <Area
                  yAxisId="score"
                  type="monotone"
                  dataKey="roundedScore"
                  name="Odak Skoru"
                  stroke="var(--status-available)"
                  strokeWidth={2.5}
                  fill="url(#focusScoreFill)"
                  dot={{ r: 3, fill: 'var(--status-available)' }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div
            className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: 'var(--status-available)' }}
              />
              Odak Skoru (0–100)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: 'var(--status-focus)' }}
              />
              Kapı Tıklaması
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: 'var(--status-warning)' }}
              />
              Işık Değişimi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              Gürültü
            </span>
          </div>
        </div>
      )}
    </GlassCard>
  );
});
