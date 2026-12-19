import { memo, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, DoorOpen, ShieldCheck, Sun, Volume2 } from 'lucide-react';
import type { InterruptionLog, InterruptionType } from '../../types/api';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';

export interface InterruptionFeedCardProps {
  interruptions: InterruptionLog[];
  isLoading: boolean;
}

type FilterType = 'all' | InterruptionType;

const FILTER_OPTIONS: { id: FilterType; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'knock', label: 'Kapı' },
  { id: 'light', label: 'Işık' },
  { id: 'noise', label: 'Gürültü' },
];

const TYPE_META: Record<
  InterruptionType,
  { label: string; icon: typeof DoorOpen; color: string; soft: string }
> = {
  knock: {
    label: 'Kapı Tıklaması',
    icon: DoorOpen,
    color: 'var(--status-focus)',
    soft: 'var(--status-focus-soft)',
  },
  light: {
    label: 'Işık Değişimi',
    icon: Sun,
    color: 'var(--status-warning)',
    soft: 'var(--status-warning-soft)',
  },
  noise: {
    label: 'Yüksek Gürültü',
    icon: Volume2,
    color: 'var(--accent)',
    soft: 'var(--accent-soft)',
  },
};

function formatEventTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const InterruptionFeedCard = memo(function InterruptionFeedCard({
  interruptions,
  isLoading,
}: InterruptionFeedCardProps) {
  const [filter, setFilter] = useState<FilterType>('all');

  const filtered = useMemo(
    () =>
      filter === 'all' ? interruptions : interruptions.filter((item) => item.type === filter),
    [filter, interruptions],
  );

  return (
    <GlassCard padding="md" className="flex flex-col">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4" style={{ color: 'var(--status-warning)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Anlık Kesinti Akışı
            </h3>
          </div>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Kapı tıklaması, ani ışık değişimi ve gürültü piki zaman tüneli
          </p>
        </div>

        <StatusBadge
          variant={interruptions.length > 0 ? 'warning' : 'available'}
          label={`${interruptions.length} Olay`}
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--surface-elevated)',
                color: active ? '#ffffff' : 'var(--text-secondary)',
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border-glass)'}`,
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {isLoading && interruptions.length === 0 ? (
        <SkeletonLoader lines={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="Kesinti kaydı bulunmuyor"
          description={
            filter === 'all'
              ? 'Odanız sakin görünüyor. Yeni bir kapı tıklaması, ışık veya gürültü olayı algılandığında burada anlık görünecektir.'
              : 'Seçilen filtre için kayıtlı kesinti olayı bulunamadı.'
          }
        />
      ) : (
        <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {filtered.map((item) => {
              const meta = TYPE_META[item.type] ?? TYPE_META.noise;
              const Icon = meta.icon;
              const severityPct = Math.max(0, Math.min(100, Math.round(item.severity)));

              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-xl p-3.5"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    border: '1px solid var(--border-glass)',
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: meta.soft, color: meta.color }}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="text-sm font-semibold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {meta.label}
                          </span>
                          <span
                            className="rounded-md px-1.5 py-0.5 font-mono text-[10px] uppercase"
                            style={{
                              backgroundColor: 'var(--surface-glass)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {item.source}
                          </span>
                        </div>
                        <p
                          className="mt-0.5 text-xs leading-relaxed"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {item.details || 'Sensör eşiği aşıldı.'}
                        </p>
                      </div>
                    </div>

                    <span
                      className="shrink-0 font-mono text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {formatEventTime(item.timestamp)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <div
                      className="h-1.5 flex-1 overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--border-glass)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${severityPct}%`,
                          backgroundColor: meta.color,
                        }}
                      />
                    </div>
                    <span
                      className="font-mono text-[11px] font-semibold"
                      style={{ color: meta.color }}
                    >
                      Şiddet %{severityPct}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </GlassCard>
  );
});
