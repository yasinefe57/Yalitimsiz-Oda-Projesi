import { memo, useMemo } from 'react';
import { Activity, Sun, Volume2 } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SensorReading } from '../../types/api';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';

export interface LiveSensorChartProps {
  readings: SensorReading[];
  isLoading: boolean;
}

interface ChartPoint {
  time: string;
  noise: number;
  ldr: number;
  knock: boolean;
}

function formatAxisTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const LiveSensorChart = memo(function LiveSensorChart({
  readings,
  isLoading,
}: LiveSensorChartProps) {
  const chartData = useMemo<ChartPoint[]>(
    () =>
      readings.map((r) => ({
        time: formatAxisTime(r.timestamp),
        noise: Number(r.noise_level.toFixed(1)),
        ldr: r.ldr_value,
        knock: r.knock_detected,
      })),
    [readings],
  );

  const latest = readings.length > 0 ? readings[readings.length - 1] : null;
  const isNoisy = (latest?.noise_level ?? 0) >= 65;

  return (
    <GlassCard padding="md" className="flex flex-col">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Canlı Sensör Akışı
            </h3>
          </div>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Gerçek zamanlı ortam gürültüsü (dB) ve LDR ışık seviyesi (0–1023)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            variant={isNoisy ? 'warning' : 'accent'}
            label={`Gürültü: ${latest ? `${latest.noise_level.toFixed(1)} dB` : '—'}`}
            icon={<Volume2 className="h-3.5 w-3.5" />}
          />
          <StatusBadge
            variant="neutral"
            label={`Işık (LDR): ${latest ? latest.ldr_value : '—'}`}
            icon={<Sun className="h-3.5 w-3.5" />}
          />
        </div>
      </div>

      {isLoading && readings.length === 0 ? (
        <div className="py-10">
          <SkeletonLoader lines={5} />
        </div>
      ) : chartData.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-6 w-6" />}
          title="Henüz sensör verisi alınmadı"
          description="Backend simülatörü veya Arduino cihazı veri gönderdiğinde canlı gürültü ve ışık grafiği burada akmaya başlayacaktır."
          className="my-2"
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="noiseAreaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="time"
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                yAxisId="noise"
                domain={[0, 110]}
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                unit=" dB"
              />
              <YAxis
                yAxisId="ldr"
                orientation="right"
                domain={[0, 1024]}
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--chart-tooltip-bg)',
                  borderColor: 'var(--border-glass-strong)',
                  borderRadius: '0.75rem',
                  color: 'var(--text-primary)',
                  fontSize: '12px',
                  boxShadow: 'var(--shadow-glass)',
                }}
                labelStyle={{ color: 'var(--text-secondary)', marginBottom: '4px' }}
              />
              <Area
                yAxisId="noise"
                type="monotone"
                dataKey="noise"
                name="Gürültü (dB)"
                stroke="var(--accent)"
                strokeWidth={2.2}
                fill="url(#noiseAreaGradient)"
                isAnimationActive={false}
              />
              <Line
                yAxisId="ldr"
                type="monotone"
                dataKey="ldr"
                name="Işık (LDR)"
                stroke="var(--status-warning)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      <div
        className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
        style={{ borderColor: 'var(--border-glass)', color: 'var(--text-muted)' }}
      >
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
            Gürültü (dB)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--status-warning)' }}
            />
            Işık (LDR)
          </span>
        </div>
        <span className="font-mono">Son {chartData.length} örnek</span>
      </div>
    </GlassCard>
  );
});
