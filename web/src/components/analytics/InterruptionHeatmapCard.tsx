import { memo, useMemo, useState } from 'react';
import { Flame, Grid3X3 } from 'lucide-react';
import type { HeatmapCell, HeatmapResponse } from '../../types/api';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonBlock } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';

export interface InterruptionHeatmapCardProps {
  heatmap: HeatmapResponse | null;
  isLoading: boolean;
}

const DAY_LABELS_TR: Record<string, string> = {
  Mon: 'Pzt',
  Tue: 'Sal',
  Wed: 'Çar',
  Thu: 'Per',
  Fri: 'Cum',
  Sat: 'Cmt',
  Sun: 'Paz',
};

const DAY_FULL_TR: Record<string, string> = {
  Mon: 'Pazartesi',
  Tue: 'Salı',
  Wed: 'Çarşamba',
  Thu: 'Perşembe',
  Fri: 'Cuma',
  Sat: 'Cumartesi',
  Sun: 'Pazar',
};

function getCellBackground(intensity: number, count: number): string {
  if (count === 0 || intensity <= 0) {
    return 'var(--surface-elevated)';
  }
  if (intensity < 0.25) {
    return 'rgba(99, 102, 241, 0.28)';
  }
  if (intensity < 0.5) {
    return 'rgba(245, 158, 11, 0.45)';
  }
  if (intensity < 0.75) {
    return 'rgba(244, 63, 94, 0.62)';
  }
  return 'rgba(244, 63, 94, 0.92)';
}

function getIntensityLabel(intensity: number, count: number): string {
  if (count === 0) return 'Sakin';
  if (intensity < 0.25) return 'Düşük';
  if (intensity < 0.5) return 'Orta';
  if (intensity < 0.75) return 'Yüksek';
  return 'Çok Yoğun';
}

export const InterruptionHeatmapCard = memo(function InterruptionHeatmapCard({
  heatmap,
  isLoading,
}: InterruptionHeatmapCardProps) {
  const [activeCell, setActiveCell] = useState<HeatmapCell | null>(null);

  const cellMap = useMemo(() => {
    const map = new Map<string, HeatmapCell>();
    if (!heatmap) return map;
    for (const cell of heatmap.cells) {
      map.set(`${cell.day_of_week}-${cell.hour}`, cell);
    }
    return map;
  }, [heatmap]);

  const hours = useMemo(() => heatmap?.hours ?? Array.from({ length: 24 }, (_, i) => i), [heatmap]);
  const days = useMemo(
    () => heatmap?.days ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    [heatmap],
  );

  const peakText = useMemo(() => {
    if (!heatmap || !heatmap.peak_day || heatmap.peak_hour === null) return null;
    const dayName = DAY_FULL_TR[heatmap.peak_day] ?? heatmap.peak_day;
    const hourStr = `${String(heatmap.peak_hour).padStart(2, '0')}:00`;
    return `${dayName} ${hourStr}`;
  }, [heatmap]);

  return (
    <GlassCard className="flex flex-col">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--status-focus-soft)', color: 'var(--status-focus)' }}
          >
            <Grid3X3 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Kesinti Isı Haritası
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Gün × Saat bazlı kesinti yoğunluğu (hücrelerin üzerine gelin)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {peakText ? (
            <StatusBadge
              variant="focus"
              label={`Zirve: ${peakText}`}
              icon={<Flame className="h-3.5 w-3.5" />}
            />
          ) : null}
          {heatmap ? (
            <StatusBadge variant="neutral" label={`${heatmap.total_interruptions} kesinti`} />
          ) : null}
        </div>
      </div>

      {isLoading && !heatmap ? (
        <div className="space-y-2.5">
          {Array.from({ length: 7 }).map((_, idx) => (
            <SkeletonBlock key={idx} className="h-6 w-full" />
          ))}
        </div>
      ) : !heatmap || heatmap.total_interruptions === 0 ? (
        <EmptyState
          icon={<Grid3X3 className="h-5 w-5" />}
          title="Henüz kesinti ısı verisi yok"
          description="Seçili zaman aralığında kesinti kaydedildiğinde gün ve saat bazlı yoğunluk matrisi burada görüntülenecek."
        />
      ) : (
        <>
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[640px]">
              {/* Hour axis header */}
              <div className="mb-1.5 grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1">
                <div />
                {hours.map((hour) => (
                  <div
                    key={hour}
                    className="text-center font-mono text-[10px]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {hour % 2 === 0 ? String(hour).padStart(2, '0') : ''}
                  </div>
                ))}
              </div>

              {/* 7 day rows */}
              <div className="space-y-1">
                {days.map((day, dayIdx) => (
                  <div
                    key={day}
                    className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] items-center gap-1"
                  >
                    <span
                      className="pr-1.5 text-right text-xs font-semibold"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {DAY_LABELS_TR[day] ?? day}
                    </span>

                    {hours.map((hour) => {
                      const cell = cellMap.get(`${dayIdx}-${hour}`) ?? {
                        day_of_week: dayIdx,
                        day_name: day,
                        hour,
                        count: heatmap.matrix[dayIdx]?.[hour] ?? 0,
                        avg_severity: 0,
                        intensity: 0,
                      };

                      const isSelected =
                        activeCell?.day_of_week === cell.day_of_week &&
                        activeCell?.hour === cell.hour;

                      return (
                        <button
                          key={hour}
                          type="button"
                          onMouseEnter={() => setActiveCell(cell)}
                          onFocus={() => setActiveCell(cell)}
                          onMouseLeave={() => setActiveCell(null)}
                          onBlur={() => setActiveCell(null)}
                          aria-label={`${DAY_FULL_TR[day] ?? day} ${String(hour).padStart(2, '0')}:00 - ${cell.count} kesinti`}
                          className="aspect-square w-full rounded-[5px] transition-transform duration-150 hover:scale-115 focus:outline-none focus:ring-2"
                          style={{
                            backgroundColor: getCellBackground(cell.intensity, cell.count),
                            border: isSelected
                              ? '1.5px solid var(--text-primary)'
                              : '1px solid var(--border-glass)',
                          }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Tooltip Bar & Intensity Legend */}
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              border: '1px solid var(--border-glass)',
            }}
          >
            <div className="min-h-[20px]">
              {activeCell ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {DAY_FULL_TR[activeCell.day_name] ?? activeCell.day_name},{' '}
                    {String(activeCell.hour).padStart(2, '0')}:00–
                    {String((activeCell.hour + 1) % 24).padStart(2, '0')}:00
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>•</span>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>{activeCell.count}</strong> kesinti
                  </span>
                  {activeCell.count > 0 ? (
                    <>
                      <span style={{ color: 'var(--text-muted)' }}>•</span>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Ort. Şiddet:{' '}
                        <strong style={{ color: 'var(--status-focus)' }}>
                          %{Math.round(activeCell.avg_severity)}
                        </strong>
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>•</span>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        {getIntensityLabel(activeCell.intensity, activeCell.count)}
                      </span>
                    </>
                  ) : null}
                </div>
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>
                  Detaylı kesinti sayısını ve ortalama şiddeti görmek için bir hücrenin üzerine gelin.
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Az
              </span>
              {[0, 0.2, 0.45, 0.7, 0.95].map((level, idx) => (
                <span
                  key={idx}
                  className="inline-block h-3 w-3 rounded-[3px]"
                  style={{
                    backgroundColor: getCellBackground(level, level === 0 ? 0 : 1),
                    border: '1px solid var(--border-glass)',
                  }}
                />
              ))}
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Yoğun
              </span>
            </div>
          </div>
        </>
      )}
    </GlassCard>
  );
});
