import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { InterruptionFeedCard } from './components/dashboard/InterruptionFeedCard';
import { LiveSensorChart } from './components/dashboard/LiveSensorChart';
import { PomodoroTimerCard } from './components/dashboard/PomodoroTimerCard';
import { RoomStatusCard } from './components/dashboard/RoomStatusCard';
import { TopNav } from './components/layout/TopNav';
import { GlassCard } from './components/ui/GlassCard';
import { ToastProvider } from './components/ui/ToastProvider';
import { useToast } from './components/ui/toastContext';
import { ThemeProvider } from './context/ThemeProvider';
import { useOdakSocket } from './hooks/useOdakSocket';
import { ApiError, apiClient } from './lib/apiClient';
import type {
  FocusSession,
  InterruptionLog,
  RoomMode,
  RoomState,
  SensorReading,
  WsConnectionStatus,
  WsServerEvent,
} from './types/api';

const MAX_SENSOR_POINTS = 40;
const MAX_INTERRUPTION_ITEMS = 50;

const INTERRUPTION_LABELS: Record<InterruptionLog['type'], string> = {
  knock: 'Kapı Tıklaması Algılandı',
  light: 'Ani Işık Değişimi Algılandı',
  noise: 'Yüksek Gürültü Algılandı',
};

async function fetchDashboardSnapshot() {
  const [stateRes, sessionsRes, latestSensorRes, interruptionsRes] = await Promise.all([
    apiClient.getRoomState(),
    apiClient.listSessions({ activeOnly: true, limit: 1 }),
    apiClient.getLatestSensor(),
    apiClient.listInterruptions({ limit: 30 }),
  ]);

  return {
    roomState: stateRes,
    activeSession: sessionsRes[0] ?? null,
    sensorReadings: latestSensorRes ? [latestSensorRes] : [],
    interruptions: interruptionsRes,
  };
}

function DashboardContent() {
  const { pushToast } = useToast();

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [sensorReadings, setSensorReadings] = useState<SensorReading[]>([]);
  const [interruptions, setInterruptions] = useState<InterruptionLog[]>([]);

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isTogglingMode, setIsTogglingMode] = useState(false);
  const [isMutatingSession, setIsMutatingSession] = useState(false);

  const prevWsStatusRef = useRef<WsConnectionStatus>('connecting');

  const fetchInitialData = useCallback(async () => {
    setIsInitialLoading(true);
    setLoadError(null);
    try {
      const snapshot = await fetchDashboardSnapshot();
      setRoomState(snapshot.roomState);
      setActiveSession(snapshot.activeSession);
      setSensorReadings(snapshot.sensorReadings);
      setInterruptions(snapshot.interruptions);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : 'Backend sunucusuna bağlanılamadı. Sunucunun çalıştığından emin olun.';
      setLoadError(message);
      pushToast({
        title: 'Veri Yükleme Hatası',
        description: message,
        tone: 'error',
      });
    } finally {
      setIsInitialLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    let cancelled = false;

    void fetchDashboardSnapshot()
      .then((snapshot) => {
        if (cancelled) return;
        setRoomState(snapshot.roomState);
        setActiveSession(snapshot.activeSession);
        setSensorReadings(snapshot.sensorReadings);
        setInterruptions(snapshot.interruptions);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof ApiError
            ? err.detail
            : 'Backend sunucusuna bağlanılamadı. Sunucunun çalıştığından emin olun.';
        setLoadError(message);
        pushToast({
          title: 'Veri Yükleme Hatası',
          description: message,
          tone: 'error',
        });
      })
      .finally(() => {
        if (!cancelled) {
          setIsInitialLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pushToast]);

  const handleWsEvent = useCallback(
    (event: WsServerEvent) => {
      switch (event.type) {
        case 'sensor_reading': {
          const reading = event.data;
          setSensorReadings((prev) => {
            if (prev.length > 0 && prev[prev.length - 1]?.id === reading.id) {
              return prev;
            }
            return [...prev, reading].slice(-MAX_SENSOR_POINTS);
          });
          break;
        }
        case 'interruption_detected': {
          const item = event.data;
          setInterruptions((prev) => {
            if (prev.some((existing) => existing.id === item.id)) {
              return prev;
            }
            return [item, ...prev].slice(0, MAX_INTERRUPTION_ITEMS);
          });
          setActiveSession((prev) => {
            if (prev && item.session_id === prev.id) {
              return { ...prev, interruption_count: prev.interruption_count + 1 };
            }
            return prev;
          });
          pushToast({
            title: INTERRUPTION_LABELS[item.type] ?? 'Kesinti Algılandı',
            description: item.details ?? `Şiddet %${Math.round(item.severity)}`,
            tone: 'warning',
          });
          break;
        }
        case 'room_state_updated': {
          setRoomState(event.data);
          break;
        }
        case 'session_started': {
          setActiveSession(event.data);
          break;
        }
        case 'session_stopped': {
          setActiveSession((prev) => (prev?.id === event.data.id ? null : prev));
          break;
        }
        default:
          break;
      }
    },
    [pushToast],
  );

  const handleWsStatusChange = useCallback(
    (nextStatus: WsConnectionStatus) => {
      const prev = prevWsStatusRef.current;
      prevWsStatusRef.current = nextStatus;

      if (prev === 'reconnecting' && nextStatus === 'connected') {
        pushToast({
          title: 'Canlı Bağlantı Yenilendi',
          description: 'WebSocket akışı başarıyla yeniden kuruldu.',
          tone: 'success',
        });
        void fetchInitialData();
      }
    },
    [fetchInitialData, pushToast],
  );

  const { status: wsStatus, reconnectAttempt, reconnectNow } = useOdakSocket({
    onEvent: handleWsEvent,
    onStatusChange: handleWsStatusChange,
  });

  const handleToggleMode = useCallback(
    async (nextMode: RoomMode) => {
      setIsTogglingMode(true);
      try {
        const updated = await apiClient.updateRoomState({
          status: nextMode,
          led_color: nextMode === 'FOCUS' ? 'RED' : 'GREEN',
        });
        setRoomState(updated);
        pushToast({
          title: nextMode === 'FOCUS' ? 'Odak Modu Etkinleştirildi' : 'Oda Müsait Olarak İşaretlendi',
          description:
            nextMode === 'FOCUS'
              ? 'Kapı LED’i kırmızıya geçirildi.'
              : 'Kapı LED’i yeşile geçirildi.',
          tone: nextMode === 'FOCUS' ? 'info' : 'success',
        });
      } catch (err) {
        const message = err instanceof ApiError ? err.detail : 'Oda durumu güncellenemedi.';
        pushToast({
          title: 'Durum Güncellenemedi',
          description: message,
          tone: 'error',
        });
      } finally {
        setIsTogglingMode(false);
      }
    },
    [pushToast],
  );

  const handleStartSession = useCallback(
    async (durationMinutes: number, notes?: string) => {
      setIsMutatingSession(true);
      try {
        const session = await apiClient.createSession({
          target_duration_minutes: durationMinutes,
          mode: 'pomodoro',
          notes: notes ?? null,
        });
        setActiveSession(session);
        pushToast({
          title: 'Odak Seansı Başlatıldı',
          description: `${durationMinutes} dakikalık seans aktif, oda odak moduna geçti.`,
          tone: 'success',
        });
      } catch (err) {
        const message = err instanceof ApiError ? err.detail : 'Odak seansı başlatılamadı.';
        pushToast({
          title: 'Seans Başlatılamadı',
          description: message,
          tone: 'error',
        });
      } finally {
        setIsMutatingSession(false);
      }
    },
    [pushToast],
  );

  const handleStopSession = useCallback(
    async (sessionId: number) => {
      setIsMutatingSession(true);
      try {
        const stopped = await apiClient.stopSession(sessionId);
        setActiveSession(null);
        pushToast({
          title: 'Seans Tamamlandı',
          description: `Odak skoru: ${stopped.focus_score ?? 100}/100 • ${stopped.interruption_count} kesinti`,
          tone: 'info',
        });
      } catch (err) {
        const message = err instanceof ApiError ? err.detail : 'Seans durdurulamadı.';
        pushToast({
          title: 'Seans Durdurulamadı',
          description: message,
          tone: 'error',
        });
      } finally {
        setIsMutatingSession(false);
      }
    },
    [pushToast],
  );

  return (
    <div className="min-h-screen">
      <TopNav
        wsStatus={wsStatus}
        reconnectAttempt={reconnectAttempt}
        onReconnect={reconnectNow}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {loadError ? (
          <GlassCard
            padding="sm"
            className="flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--status-warning)' }}
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0" style={{ color: 'var(--status-warning)' }} />
              <div className="text-xs sm:text-sm">
                <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Sunucu bağlantısı kurulamadı
                </p>
                <p style={{ color: 'var(--text-secondary)' }}>{loadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchInitialData()}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Tekrar Dene</span>
            </button>
          </GlassCard>
        ) : null}

        <RoomStatusCard
          roomState={roomState}
          isLoading={isInitialLoading}
          isToggling={isTogglingMode}
          wsStatus={wsStatus}
          onToggleMode={(mode) => void handleToggleMode(mode)}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 xl:col-span-8">
            <LiveSensorChart readings={sensorReadings} isLoading={isInitialLoading} />
          </div>
          <div className="lg:col-span-5 xl:col-span-4">
            <PomodoroTimerCard
              activeSession={activeSession}
              isLoading={isInitialLoading}
              isMutating={isMutatingSession}
              onStartSession={handleStartSession}
              onStopSession={handleStopSession}
            />
          </div>
        </div>

        <InterruptionFeedCard interruptions={interruptions} isLoading={isInitialLoading} />
      </main>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <DashboardContent />
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
