import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Loader2, Play, Square, Timer } from 'lucide-react';
import type { FocusSession } from '../../types/api';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';

export interface PomodoroTimerCardProps {
  activeSession: FocusSession | null;
  isLoading: boolean;
  isMutating: boolean;
  onStartSession: (durationMinutes: number, notes?: string) => Promise<void>;
  onStopSession: (sessionId: number) => Promise<void>;
}

const PRESET_MINUTES = [15, 25, 45, 60] as const;
const RING_RADIUS = 82;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function PomodoroTimerCard({
  activeSession,
  isLoading,
  isMutating,
  onStartSession,
  onStopSession,
}: PomodoroTimerCardProps) {
  const [selectedMinutes, setSelectedMinutes] = useState<number>(25);
  const [notes, setNotes] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!activeSession?.is_active) {
      return;
    }
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => {
      window.clearInterval(interval);
    };
  }, [activeSession?.id, activeSession?.is_active]);

  const { remainingSeconds, progressRatio, isOvertime } = useMemo(() => {
    if (!activeSession?.is_active) {
      return {
        remainingSeconds: selectedMinutes * 60,
        progressRatio: 0,
        isOvertime: false,
      };
    }

    const totalSec = Math.max(60, activeSession.target_duration_minutes * 60);
    const startedMs = new Date(activeSession.started_at).getTime();
    const elapsedSec = Number.isNaN(startedMs) ? 0 : Math.max(0, (nowMs - startedMs) / 1000);
    const remaining = totalSec - elapsedSec;

    return {
      remainingSeconds: Math.max(0, remaining),
      progressRatio: Math.min(1, elapsedSec / totalSec),
      isOvertime: remaining <= 0,
    };
  }, [activeSession, nowMs, selectedMinutes]);

  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progressRatio);
  const isActive = Boolean(activeSession?.is_active);

  const handleStart = async () => {
    await onStartSession(selectedMinutes, notes.trim() || undefined);
    setNotes('');
  };

  if (isLoading && !activeSession) {
    return (
      <GlassCard padding="md">
        <SkeletonLoader lines={5} />
      </GlassCard>
    );
  }

  return (
    <GlassCard padding="md" className="flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4" style={{ color: 'var(--status-focus)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Pomodoro Zamanlayıcısı
            </h3>
          </div>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Backend ile senkronize odak seansı takibi
          </p>
        </div>

        <StatusBadge
          variant={isActive ? (isOvertime ? 'available' : 'focus') : 'neutral'}
          label={isActive ? (isOvertime ? 'Hedef Tamamlandı' : 'Seans Aktif') : 'Hazır'}
          pulse={isActive && !isOvertime}
        />
      </div>

      <div className="my-5 flex flex-col items-center justify-center">
        <div className="relative flex h-48 w-48 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 192 192" aria-hidden="true">
            <circle
              cx="96"
              cy="96"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--border-glass-strong)"
              strokeWidth="10"
            />
            <motion.circle
              cx="96"
              cy="96"
              r={RING_RADIUS}
              fill="none"
              stroke={
                isActive
                  ? isOvertime
                    ? 'var(--status-available)'
                    : 'var(--status-focus)'
                  : 'var(--accent)'
              }
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              animate={{ strokeDashoffset }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              className="font-mono text-4xl font-extrabold tracking-tight tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {formatDuration(remainingSeconds)}
            </span>
            <span className="mt-1 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              {isActive
                ? `%${Math.round(progressRatio * 100)} tamamlandı`
                : `${selectedMinutes} dk hedef`}
            </span>
            {isActive && activeSession ? (
              <span
                className="mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor:
                    activeSession.interruption_count > 0
                      ? 'var(--status-warning-soft)'
                      : 'var(--status-available-soft)',
                  color:
                    activeSession.interruption_count > 0
                      ? 'var(--status-warning)'
                      : 'var(--status-available)',
                }}
              >
                <AlertCircle className="h-3 w-3" />
                {activeSession.interruption_count} kesinti
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {!isActive ? (
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {PRESET_MINUTES.map((mins) => {
              const selected = selectedMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setSelectedMinutes(mins)}
                  className="rounded-xl py-2 font-mono text-xs font-semibold transition-all"
                  style={{
                    backgroundColor: selected ? 'var(--accent)' : 'var(--surface-elevated)',
                    color: selected ? '#ffffff' : 'var(--text-primary)',
                    border: `1px solid ${selected ? 'var(--accent)' : 'var(--border-glass)'}`,
                  }}
                >
                  {mins} dk
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={120}
            placeholder="Seans notu (opsiyonel, örn. Tez yazımı)"
            className="w-full rounded-xl px-3.5 py-2.5 text-xs outline-none transition-colors"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-glass)',
            }}
          />

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={isMutating}
            onClick={() => void handleStart()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-md transition-opacity disabled:cursor-not-allowed disabled:opacity-65"
            style={{
              backgroundColor: 'var(--accent)',
            }}
          >
            {isMutating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>Odak Seansını Başlat</span>
          </motion.button>
        </div>
      ) : (
        <div className="space-y-3">
          {activeSession?.notes ? (
            <div
              className="rounded-xl px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-glass)',
              }}
            >
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                Not:
              </span>{' '}
              {activeSession.notes}
            </div>
          ) : null}

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={isMutating || !activeSession}
            onClick={() => {
              if (activeSession) {
                void onStopSession(activeSession.id);
              }
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-md transition-opacity disabled:cursor-not-allowed disabled:opacity-65"
            style={{
              backgroundColor: 'var(--status-focus)',
            }}
          >
            {isMutating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Square className="h-4 w-4" />
            )}
            <span>Seansı Bitir &amp; Kaydet</span>
          </motion.button>
        </div>
      )}
    </GlassCard>
  );
}
