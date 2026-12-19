import { memo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellOff, CheckCircle2, Lightbulb, Loader2, Power, Radio } from 'lucide-react';
import type { RoomMode, RoomState, WsConnectionStatus } from '../../types/api';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';

export interface RoomStatusCardProps {
  roomState: RoomState | null;
  isLoading: boolean;
  isToggling: boolean;
  wsStatus: WsConnectionStatus;
  onToggleMode: (nextMode: RoomMode) => void;
}

function formatUpdatedTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Az önce';
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const RoomStatusCard = memo(function RoomStatusCard({
  roomState,
  isLoading,
  isToggling,
  wsStatus,
  onToggleMode,
}: RoomStatusCardProps) {
  if (isLoading && !roomState) {
    return (
      <GlassCard padding="lg">
        <SkeletonLoader lines={4} />
      </GlassCard>
    );
  }

  const isFocus = roomState?.status === 'FOCUS';
  const nextMode: RoomMode = isFocus ? 'AVAILABLE' : 'FOCUS';
  const accentColor = isFocus ? 'var(--status-focus)' : 'var(--status-available)';
  const softBg = isFocus ? 'var(--status-focus-soft)' : 'var(--status-available-soft)';
  const glowColor = isFocus ? 'var(--status-focus-glow)' : 'var(--status-available-glow)';

  return (
    <GlassCard padding="lg" className="relative overflow-hidden">
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full blur-3xl"
        animate={{ backgroundColor: glowColor }}
        transition={{ duration: 0.45 }}
      />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4 sm:gap-5">
          <motion.div
            animate={{
              backgroundColor: softBg,
              boxShadow: `0 0 28px 0 ${glowColor}`,
            }}
            transition={{ duration: 0.35 }}
            className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border sm:h-20 sm:w-20"
            style={{ borderColor: accentColor }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={isFocus ? 'focus' : 'available'}
                initial={{ opacity: 0, scale: 0.7, rotate: -15 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.7, rotate: 15 }}
                transition={{ duration: 0.22 }}
                style={{ color: accentColor }}
              >
                {isFocus ? (
                  <BellOff className="h-8 w-8 sm:h-9 sm:w-9" />
                ) : (
                  <CheckCircle2 className="h-8 w-8 sm:h-9 sm:w-9" />
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                variant={isFocus ? 'focus' : 'available'}
                label={isFocus ? 'Kırmızı LED • Rahatsız Etmeyin' : 'Yeşil LED • Müsait'}
                pulse={wsStatus === 'connected'}
              />
              {roomState?.active_session_id ? (
                <StatusBadge
                  variant="accent"
                  label={`Aktif Seans #${roomState.active_session_id}`}
                />
              ) : null}
            </div>

            <AnimatePresence mode="wait">
              <motion.h2
                key={isFocus ? 'title-focus' : 'title-available'}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl"
                style={{ color: 'var(--text-primary)' }}
              >
                {isFocus ? 'ODAK MODU AKTİF' : 'ODA MÜSAİT'}
              </motion.h2>
            </AnimatePresence>

            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {isFocus
                ? 'Kapı dışı uyarı LED’i kırmızı yanıyor. Kesinti sensörleri yüksek hassasiyette izleniyor.'
                : 'Kapı dışı LED yeşil yanıyor. Yeni bir odak seansı başlatabilir veya tek tıkla moda geçebilirsiniz.'}
            </p>

            <div
              className="mt-3 flex flex-wrap items-center gap-4 text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5" style={{ color: accentColor }} />
                LED Durumu:{' '}
                <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>
                  {roomState?.led_color ?? (isFocus ? 'RED' : 'GREEN')}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5" />
                Son Güncelleme:{' '}
                <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>
                  {roomState ? formatUpdatedTime(roomState.updated_at) : '—'}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center lg:flex-col lg:items-end">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={isToggling}
            onClick={() => onToggleMode(nextMode)}
            className="inline-flex items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-sm font-bold text-white shadow-lg transition-opacity disabled:cursor-not-allowed disabled:opacity-65"
            style={{
              backgroundColor: isFocus ? 'var(--status-available)' : 'var(--status-focus)',
              boxShadow: isFocus
                ? '0 10px 24px -6px var(--status-available-glow)'
                : '0 10px 24px -6px var(--status-focus-glow)',
            }}
          >
            {isToggling ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Power className="h-4 w-4" />
            )}
            <span>{isFocus ? 'Müsait Moduna Geç' : 'Odak Moduna Geç'}</span>
          </motion.button>
          <span className="text-center text-[11px] lg:text-right" style={{ color: 'var(--text-muted)' }}>
            Tek tıkla donanım LED &amp; WebSocket senkronizasyonu
          </span>
        </div>
      </div>
    </GlassCard>
  );
});
