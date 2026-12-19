import { memo, useMemo } from 'react';
import {
  Activity,
  Award,
  Clock,
  DoorOpen,
  Flame,
  Sun,
  TimerReset,
  Volume2,
  Zap,
} from 'lucide-react';
import type { AnalyticsSummary } from '../../types/api';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonBlock } from '../ui/SkeletonLoader';

export interface AnalyticsSummaryCardsProps {
  summary: AnalyticsSummary | null;
  isLoading: boolean;
}

function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0 dk';
  if (minutes < 60) return `${Math.round(minutes)} dk`;
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins > 0 ? `${hrs} sa ${mins} dk` : `${hrs} sa`;
}

function formatRecovery(seconds: number): string {
  if (seconds <= 0) return '0 sn';
  if (seconds < 60) return `${Math.round(seconds)} sn`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return rem > 0 ? `${mins} dk ${rem} sn` : `${mins} dk`;
}

export const AnalyticsSummaryCards = memo(function AnalyticsSummaryCards({
  summary,
  isLoading,
}: AnalyticsSummaryCardsProps) {
  const distribution = useMemo(() => {
    const knock = summary?.interruptions_by_type.knock ?? 0;
    const light = summary?.interruptions_by_type.light ?? 0;
    const noise = summary?.interruptions_by_type.noise ?? 0;
    const total = Math.max(knock + light + noise, 1);

    return {
      knock,
      light,
      noise,
      totalRaw: knock + light + noise,
      knockPct: Math.round((knock / total) * 100),
      lightPct: Math.round((light / total) * 100),
      noisePct: Math.round((noise / total) * 100),
    };
  }, [summary]);

  if (isLoading && !summary) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <GlassCard key={idx} padding="sm" className="space-y-3">
            <SkeletonBlock className="h-4 w-28" />
            <SkeletonBlock className="h-8 w-24" />
            <SkeletonBlock className="h-3 w-36" />
          </GlassCard>
        ))}
      </div>
    );
  }

  const avgScore = Math.round(summary?.average_focus_score ?? 0);
  const bestScore = Math.round(summary?.best_focus_score ?? 0);
  const scoreColor =
    avgScore >= 80
      ? 'var(--status-available)'
      : avgScore >= 55
        ? 'var(--status-warning)'
        : 'var(--status-focus)';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassCard padding="sm" interactive>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Ortalama Odak Skoru
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-bold" style={{ color: scoreColor }}>
                  {avgScore}
                </span>
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  / 100
                </span>
              </div>
            </div>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Award className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-2.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            En yüksek skor:{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{bestScore}/100</strong> •{' '}
            {summary?.completed_sessions ?? 0} tamamlanan seans
          </p>
        </GlassCard>

        <GlassCard padding="sm" interactive>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Toplam Odak Süresi
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span
                  className="font-mono text-2xl font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {formatDuration(summary?.total_focus_minutes ?? 0)}
                </span>
              </div>
            </div>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--status-available-soft)',
                color: 'var(--status-available)',
              }}
            >
              <Clock className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5" style={{ color: 'var(--status-warning)' }} />
              <strong style={{ color: 'var(--text-primary)' }}>
                {summary?.current_streak_days ?? 0} gün
              </strong>{' '}
              seri
            </span>
            <span>En uzun kesintisiz: {formatDuration(summary?.longest_uninterrupted_minutes ?? 0)}</span>
          </div>
        </GlassCard>

        <GlassCard padding="sm" interactive>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Toparlanma Süresi
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span
                  className="font-mono text-2xl font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {formatRecovery(summary?.recovery.avg_recovery_seconds ?? 0)}
                </span>
              </div>
            </div>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--status-warning-soft)',
                color: 'var(--status-warning)',
              }}
            >
              <TimerReset className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-2.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Medyan:{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {formatRecovery(summary?.recovery.median_recovery_seconds ?? 0)}
            </strong>{' '}
            • {summary?.recovery.recovered_interruptions ?? 0} toparlandı
          </p>
        </GlassCard>

        <GlassCard padding="sm" interactive>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Toplam Kesinti
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span
                  className="font-mono text-2xl font-bold"
                  style={{ color: 'var(--status-focus)' }}
                >
                  {summary?.total_interruptions ?? 0}
                </span>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  olay
                </span>
              </div>
            </div>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--status-focus-soft)',
                color: 'var(--status-focus)',
              }}
            >
              <Activity className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <Zap className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>
              Ort. seans:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {formatDuration(summary?.average_session_minutes ?? 0)}
              </strong>
            </span>
          </div>
        </GlassCard>
      </div>

      {/* Kesinti Dağılımı & Toparlanma Özeti */}
      <GlassCard padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Kesinti Kaynağı Dağılımı
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Kapı tıklaması, ani ışık değişimi ve ortam gürültüsü oranları
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <DoorOpen className="h-3.5 w-3.5" style={{ color: 'var(--status-focus)' }} />
              Kapı: <strong style={{ color: 'var(--text-primary)' }}>{distribution.knock}</strong> ({distribution.knockPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <Sun className="h-3.5 w-3.5" style={{ color: 'var(--status-warning)' }} />
              Işık: <strong style={{ color: 'var(--text-primary)' }}>{distribution.light}</strong> ({distribution.lightPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              Gürültü: <strong style={{ color: 'var(--text-primary)' }}>{distribution.noise}</strong> ({distribution.noisePct}%)
            </span>
          </div>
        </div>

        <div
          className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--surface-elevated)' }}
          role="img"
          aria-label={`Kesinti dağılımı: Kapı ${distribution.knock}, Işık ${distribution.light}, Gürültü ${distribution.noise}`}
        >
          {distribution.totalRaw > 0 ? (
            <>
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${distribution.knockPct}%`,
                  backgroundColor: 'var(--status-focus)',
                }}
              />
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${distribution.lightPct}%`,
                  backgroundColor: 'var(--status-warning)',
                }}
              />
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${distribution.noisePct}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </>
          ) : null}
        </div>
      </GlassCard>
    </div>
  );
});
