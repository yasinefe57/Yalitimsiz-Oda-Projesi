import { memo, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Cpu,
  DoorOpen,
  RefreshCw,
  Sliders,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { ApiError, apiClient } from '../../lib/apiClient';
import type { SimulatorStatus } from '../../types/api';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/toastContext';

export interface SimulatorDrawerProps {
  isOpen: boolean;
  isSimulatorMode: boolean;
  onClose: () => void;
  onSimulatedEvent?: () => void;
}

const LDR_PRESETS = [
  { label: 'Karanlık', value: 120 },
  { label: 'Loş', value: 320 },
  { label: 'Normal', value: 580 },
  { label: 'Parlak', value: 940 },
];

const NOISE_PRESETS = [
  { label: 'Konuşma', value: 72 },
  { label: 'Yüksek', value: 86 },
  { label: 'Şiddetli', value: 104 },
];

export const SimulatorDrawer = memo(function SimulatorDrawer({
  isOpen,
  isSimulatorMode,
  onClose,
  onSimulatedEvent,
}: SimulatorDrawerProps) {
  const { pushToast } = useToast();

  const [status, setStatus] = useState<SimulatorStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);

  const [knockIntensity, setKnockIntensity] = useState(82);
  const [ldrValue, setLdrValue] = useState(580);
  const [noiseLevel, setNoiseLevel] = useState(86);

  const [busyAction, setBusyAction] = useState<'knock' | 'light' | 'noise' | null>(null);

  const fetchStatus = useCallback(async () => {
    setIsLoadingStatus(true);
    setStatusError(null);
    try {
      const next = await apiClient.getSimulatorStatus();
      setStatus(next);
      setLdrValue(next.current_ldr);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : 'Simülatör durumu alınamadı. Backend HARDWARE_MODE=simulator olmayabilir.';
      setStatusError(message);
    } finally {
      setIsLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void fetchStatus();
  }, [isOpen, fetchStatus]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleTriggerKnock = useCallback(async () => {
    setBusyAction('knock');
    try {
      await apiClient.triggerSimulatorKnock(knockIntensity);
      pushToast({
        title: 'Kapı Tıklaması Simüle Edildi',
        description: `Şiddet ${knockIntensity} olarak sensör akışına gönderildi.`,
        tone: 'info',
      });
      onSimulatedEvent?.();
      void fetchStatus();
    } catch (err) {
      const message = err instanceof ApiError ? err.detail : 'Kapı tıklaması tetiklenemedi.';
      pushToast({ title: 'Simülatör Hatası', description: message, tone: 'error' });
    } finally {
      setBusyAction(null);
    }
  }, [fetchStatus, knockIntensity, onSimulatedEvent, pushToast]);

  const handleApplyLight = useCallback(
    async (value: number) => {
      setBusyAction('light');
      setLdrValue(value);
      try {
        await apiClient.setSimulatorLight(value);
        pushToast({
          title: 'Işık Seviyesi Güncellendi',
          description: `LDR değeri ${value} olarak gönderildi.`,
          tone: 'info',
        });
        onSimulatedEvent?.();
        void fetchStatus();
      } catch (err) {
        const message = err instanceof ApiError ? err.detail : 'Işık seviyesi ayarlanamadı.';
        pushToast({ title: 'Simülatör Hatası', description: message, tone: 'error' });
      } finally {
        setBusyAction(null);
      }
    },
    [fetchStatus, onSimulatedEvent, pushToast],
  );

  const handleTriggerNoise = useCallback(
    async (level: number) => {
      setBusyAction('noise');
      setNoiseLevel(level);
      try {
        await apiClient.triggerSimulatorNoise(level);
        pushToast({
          title: 'Gürültü Piki Oluşturuldu',
          description: `${level} dB anlık gürültü olayı gönderildi.`,
          tone: 'info',
        });
        onSimulatedEvent?.();
        void fetchStatus();
      } catch (err) {
        const message = err instanceof ApiError ? err.detail : 'Gürültü piki tetiklenemedi.';
        pushToast({ title: 'Simülatör Hatası', description: message, tone: 'error' });
      } finally {
        setBusyAction(null);
      }
    },
    [fetchStatus, onSimulatedEvent, pushToast],
  );

  return (
    <AnimatePresence>
      {isOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end print:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            aria-hidden="true"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="IoT Simülatör Kontrol Çekmecesi"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="glass-panel relative z-10 flex h-full w-full max-w-md flex-col border-y-0 border-r-0"
            style={{ backgroundColor: 'var(--bg-canvas)' }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between gap-3 px-5 py-4"
              style={{ borderBottom: '1px solid var(--border-glass)' }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Sliders className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                    IoT Simülatör Çekmecesi
                  </h2>
                  <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Sunum ve canlı test olay tetikleyici
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void fetchStatus()}
                  disabled={isLoadingStatus}
                  title="Simülatör durumunu yenile"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-glass)',
                  }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingStatus ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Simülatör çekmecesini kapat"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-glass)',
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {!isSimulatorMode && statusError ? (
                <div
                  className="flex items-start gap-2.5 rounded-xl p-3.5 text-xs"
                  style={{
                    backgroundColor: 'var(--status-warning-soft)',
                    border: '1px solid var(--status-warning)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: 'var(--status-warning)' }}
                  />
                  <div>
                    <p className="font-semibold">Simülatör Modu Aktif Değil</p>
                    <p className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {statusError}
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Live simulator telemetry snapshot */}
              {status ? (
                <div
                  className="rounded-xl p-3.5"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    border: '1px solid var(--border-glass)',
                  }}
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <Cpu className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                      Canlı Durum
                    </span>
                    <StatusBadge
                      variant={status.is_running ? 'available' : 'warning'}
                      label={status.is_running ? 'Çalışıyor' : 'Duraklatıldı'}
                      pulse={status.is_running}
                      className="!px-2 !py-0.5 !text-[10px]"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div
                      className="rounded-lg p-2"
                      style={{ backgroundColor: 'var(--surface-glass)' }}
                    >
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        LDR
                      </p>
                      <p className="font-mono text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {status.current_ldr}
                      </p>
                    </div>
                    <div
                      className="rounded-lg p-2"
                      style={{ backgroundColor: 'var(--surface-glass)' }}
                    >
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        Gürültü
                      </p>
                      <p className="font-mono text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {Math.round(status.current_noise_db)} dB
                      </p>
                    </div>
                    <div
                      className="rounded-lg p-2"
                      style={{ backgroundColor: 'var(--surface-glass)' }}
                    >
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        Paket
                      </p>
                      <p className="font-mono text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {status.packets_emitted}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Control 1: Door Knock */}
              <div
                className="space-y-3 rounded-xl p-4"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  border: '1px solid var(--border-glass)',
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DoorOpen className="h-4 w-4" style={{ color: 'var(--status-focus)' }} />
                    <h3 className="text-xs font-bold sm:text-sm" style={{ color: 'var(--text-primary)' }}>
                      Kapı Tıklaması
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-semibold" style={{ color: 'var(--status-focus)' }}>
                    Şiddet: {knockIntensity}
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={120}
                  step={2}
                  value={knockIntensity}
                  onChange={(e) => setKnockIntensity(Number(e.target.value))}
                  aria-label="Kapı tıklaması şiddeti"
                  className="w-full accent-rose-500"
                />
                <button
                  type="button"
                  onClick={() => void handleTriggerKnock()}
                  disabled={busyAction !== null}
                  className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--status-focus)' }}
                >
                  <DoorOpen className="h-4 w-4" />
                  <span>
                    {busyAction === 'knock' ? 'Gönderiliyor...' : 'Kapı Tıklaması Simüle Et'}
                  </span>
                </button>
              </div>

              {/* Control 2: LDR Light Level */}
              <div
                className="space-y-3 rounded-xl p-4"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  border: '1px solid var(--border-glass)',
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sun className="h-4 w-4" style={{ color: 'var(--status-warning)' }} />
                    <h3 className="text-xs font-bold sm:text-sm" style={{ color: 'var(--text-primary)' }}>
                      Işık Değiştir (LDR)
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-semibold" style={{ color: 'var(--status-warning)' }}>
                    {ldrValue} / 1023
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1023}
                  step={10}
                  value={ldrValue}
                  onChange={(e) => setLdrValue(Number(e.target.value))}
                  aria-label="LDR ışık seviyesi"
                  className="w-full accent-amber-500"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {LDR_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleApplyLight(preset.value)}
                      className="rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--surface-glass)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-glass)',
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleApplyLight(ldrValue)}
                  disabled={busyAction !== null}
                  className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--status-warning)' }}
                >
                  <Sun className="h-4 w-4" />
                  <span>
                    {busyAction === 'light' ? 'Uygulanıyor...' : `LDR Değerini Uygula (${ldrValue})`}
                  </span>
                </button>
              </div>

              {/* Control 3: Noise Spike */}
              <div
                className="space-y-3 rounded-xl p-4"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  border: '1px solid var(--border-glass)',
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    <h3 className="text-xs font-bold sm:text-sm" style={{ color: 'var(--text-primary)' }}>
                      Gürültü Piki Oluştur
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                    {noiseLevel} dB
                  </span>
                </div>
                <input
                  type="range"
                  min={55}
                  max={120}
                  step={1}
                  value={noiseLevel}
                  onChange={(e) => setNoiseLevel(Number(e.target.value))}
                  aria-label="Gürültü seviyesi dB"
                  className="w-full accent-indigo-500"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  {NOISE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleTriggerNoise(preset.value)}
                      className="rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--surface-glass)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-glass)',
                      }}
                    >
                      {preset.label} ({preset.value})
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleTriggerNoise(noiseLevel)}
                  disabled={busyAction !== null}
                  className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Volume2 className="h-4 w-4" />
                  <span>
                    {busyAction === 'noise'
                      ? 'Gönderiliyor...'
                      : `Gürültü Piki Oluştur (${noiseLevel} dB)`}
                  </span>
                </button>
              </div>
            </div>

            {/* Footer */}
            <div
              className="flex items-center justify-between px-5 py-3 text-[11px]"
              style={{
                borderTop: '1px solid var(--border-glass)',
                color: 'var(--text-muted)',
              }}
            >
              <span>Geliştirici kısayolu</span>
              <kbd
                className="rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-glass)',
                }}
              >
                Ctrl + Shift + S
              </kbd>
            </div>
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>
  );
});
