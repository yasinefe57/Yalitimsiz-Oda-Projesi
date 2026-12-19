import { memo } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Lightbulb,
  Sparkles,
  TimerReset,
  Volume2,
} from 'lucide-react';
import type {
  RecommendationCategory,
  RecommendationPriority,
  RecommendationsResponse,
} from '../../types/api';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge, type BadgeVariant } from '../ui/StatusBadge';

export interface SmartRecommendationsCardProps {
  data: RecommendationsResponse | null;
  isLoading: boolean;
}

const PRIORITY_META: Record<RecommendationPriority, { label: string; variant: BadgeVariant }> = {
  high: { label: 'Yüksek Öncelik', variant: 'focus' },
  medium: { label: 'Orta Öncelik', variant: 'warning' },
  low: { label: 'İpucu', variant: 'available' },
};

const SOURCE_LABELS: Record<string, string> = {
  knock: 'Kapı Tıklaması',
  light: 'Ani Işık Değişimi',
  noise: 'Ortam Gürültüsü',
};

function getCategoryIcon(category: RecommendationCategory) {
  switch (category) {
    case 'schedule':
      return <CalendarClock className="h-4 w-4" />;
    case 'environment':
      return <Volume2 className="h-4 w-4" />;
    case 'recovery':
      return <TimerReset className="h-4 w-4" />;
    case 'habit':
      return <CheckCircle2 className="h-4 w-4" />;
  }
}

export const SmartRecommendationsCard = memo(function SmartRecommendationsCard({
  data,
  isLoading,
}: SmartRecommendationsCardProps) {
  const recommendations = data?.recommendations ?? [];
  const bestHours = data?.best_focus_hours.slice(0, 3) ?? [];
  const worstHours = data?.worst_interruption_hours.slice(0, 3) ?? [];

  return (
    <GlassCard className="flex h-full flex-col">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{
              backgroundColor: 'var(--status-warning-soft)',
              color: 'var(--status-warning)',
            }}
          >
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Akıllı Öneriler
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Odak ve kesinti verilerinize göre kişiselleştirilmiş tavsiyeler
            </p>
          </div>
        </div>

        {data?.dominant_interruption_source ? (
          <StatusBadge
            variant="warning"
            label={`Baskın: ${SOURCE_LABELS[data.dominant_interruption_source] ?? data.dominant_interruption_source}`}
            icon={<AlertCircle className="h-3.5 w-3.5" />}
          />
        ) : null}
      </div>

      {isLoading && !data ? (
        <SkeletonLoader lines={5} />
      ) : recommendations.length === 0 ? (
        <EmptyState
          icon={<Lightbulb className="h-5 w-5" />}
          title="Öneri oluşturmak için veri toplanıyor"
          description="Birkaç odak seansı tamamladığınızda en verimli saatleriniz ve kesinti önleme önerileri burada belirecek."
          className="flex-1"
        />
      ) : (
        <div className="flex flex-1 flex-col gap-3">
          {bestHours.length > 0 || worstHours.length > 0 ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div
                className="rounded-xl p-3"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  border: '1px solid var(--border-glass)',
                }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--status-available)' }}>
                  En Verimli Saatler
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {bestHours.length > 0 ? (
                    bestHours.map((slot) => (
                      <span
                        key={slot.hour}
                        className="rounded-lg px-2 py-0.5 font-mono text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--status-available-soft)',
                          color: 'var(--status-available)',
                        }}
                      >
                        {String(slot.hour).padStart(2, '0')}:00 ({Math.round(slot.average_focus_score)})
                      </span>
                    ))
                  ) : (
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Veri bekleniyor
                    </span>
                  )}
                </div>
              </div>

              <div
                className="rounded-xl p-3"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  border: '1px solid var(--border-glass)',
                }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--status-focus)' }}>
                  Riskli Kesinti Saatleri
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {worstHours.length > 0 ? (
                    worstHours.map((slot) => (
                      <span
                        key={slot.hour}
                        className="rounded-lg px-2 py-0.5 font-mono text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--status-focus-soft)',
                          color: 'var(--status-focus)',
                        }}
                      >
                        {String(slot.hour).padStart(2, '0')}:00 ({slot.interruption_count})
                      </span>
                    ))
                  ) : (
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Riskli saat yok
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          <div className="space-y-2.5 overflow-y-auto pr-1" style={{ maxHeight: '340px' }}>
            {recommendations.map((item, idx) => {
              const priorityMeta = PRIORITY_META[item.priority];
              return (
                <div
                  key={`${item.category}-${idx}`}
                  className="rounded-xl p-3.5 transition-colors"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    border: '1px solid var(--border-glass)',
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span style={{ color: 'var(--accent)' }}>
                        {getCategoryIcon(item.category)}
                      </span>
                      <h4 className="text-xs font-bold sm:text-sm" style={{ color: 'var(--text-primary)' }}>
                        {item.title}
                      </h4>
                    </div>
                    <StatusBadge
                      variant={priorityMeta.variant}
                      label={priorityMeta.label}
                      className="!px-2 !py-0.5 !text-[10px]"
                    />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {item.description}
                  </p>
                  {item.metric_hint ? (
                    <p
                      className="mt-2 font-mono text-[11px] font-medium"
                      style={{ color: 'var(--accent)' }}
                    >
                      {item.metric_hint}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </GlassCard>
  );
});
