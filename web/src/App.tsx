import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarRange,
  RefreshCw,
} from 'lucide-react';
import { AnalyticsSummaryCards } from './components/analytics/AnalyticsSummaryCards';
import { FocusTrendsCard } from './components/analytics/FocusTrendsCard';
import { InterruptionHeatmapCard } from './components/analytics/InterruptionHeatmapCard';
import { SessionReportsTable } from './components/analytics/SessionReportsTable';
import { SmartRecommendationsCard } from './components/analytics/SmartRecommendationsCard';
import { InterruptionFeedCard } from './components/dashboard/InterruptionFeedCard';
import { LiveSensorChart } from './components/dashboard/LiveSensorChart';
import { PomodoroTimerCard } from './components/dashboard/PomodoroTimerCard';
import { RoomStatusCard } from './components/dashboard/RoomStatusCard';
import { TopNav, type DashboardView } from './components/layout/TopNav';
import { SimulatorDrawer } from './components/simulator/SimulatorDrawer';
import { GlassCard } from './components/ui/GlassCard';
import { ToastProvider } from './components/ui/ToastProvider';
import { useToast } from './components/ui/toastContext';
import { ThemeProvider } from './context/ThemeProvider';
import { useAnalyticsData } from './hooks/useAnalyticsData';
import { useOdakSocket } from './hooks/useOdakSocket';
import { ApiError, apiClient } from './lib/apiClient';
import { triggerPrintablePdfReport } from './lib/pdfReport';
import type {
  FocusSession,
  InterruptionLog,
  RoomMode,
  RoomState,
  SensorReading,
  TrendPeriod,
  WsConnectionStatus,
  WsServerEvent,
} from './types/api';

const MAX_SENSOR_POINTS = 40;
const MAX_INTERRUPTION_ITEMS = 50;
const RANGE_OPTIONS = [7, 14, 30, 90] as const;

const INTERRUPTION_LABELS: Record<InterruptionLog['type'], string> = {
  knock: 'Kapı Tıklaması Algılandı',
  light: 'Ani Işık Değişimi Algılandı',
  noise: 'Yüksek Gürültü Algılandı',
};

async function fetchDashboardSnapshot() {
  const [healthRes, stateRes, sessionsRes, latestSensorRes, interruptionsRes] = await Promise.all([
    apiClient.getHealth().catch(() => null),
    apiClient.getRoomState(),
    apiClient.listSessions({ activeOnly: true, limit: 1 }),
    apiClient.getLatestSensor(),
    apiClient.listInterruptions({ limit: 30 }),
  ]);

  return {
    isSimulatorMode: healthRes?.hardware_mode === 'simulator',
    roomState: stateRes,
    activeSession: sessionsRes[0] ?? null,
    sensorReadings: latestSensorRes ? [latestSensorRes] : [],
    interruptions: interruptionsRes,
  };
}

function DashboardContent() {
  const { pushToast } = useToast();

  const [activeView, setActiveView] = useState<DashboardView>('all');
  const [rangeDays, setRangeDays] = useState<number>(30);
  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>('daily');
  const [isSimulatorMode, setIsSimulatorMode] = useState(false);
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [sensorReadings, setSensorReadings] = useState<SensorReading[]>([]);
  const [interruptions, setInterruptions] = useState<InterruptionLog[]>([]);

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isTogglingMode, setIsTogglingMode] = useState(false);
  const [isMutatingSession, setIsMutatingSession] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);

  const prevWsStatusRef = useRef<WsConnectionStatus>('connecting');

  const {
    summary,
    heatmap,
    trends,
    recommendations,
    sessions,
    isLoading: isAnalyticsLoading,
    refreshAnalytics,
    scheduleRefresh: scheduleAnalyticsRefresh,
  } = useAnalyticsData(rangeDays, trendPeriod);

  const fetchInitialData = useCallback(async () => {
    setIsInitialLoading(true);
    setLoadError(null);
    try {
      const snapshot = await fetchDashboardSnapshot();
      setIsSimulatorMode(snapshot.isSimulatorMode);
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
        setIsSimulatorMode(snapshot.isSimulatorMode);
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

  // Developer keyboard shortcut (Ctrl+Shift+S / Cmd+Shift+S) to toggle Simulator Drawer
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        setIsSimulatorOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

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
          scheduleAnalyticsRefresh(400);
          break;
        }
        case 'room_state_updated': {
          setRoomState(event.data);
          break;
        }
        case 'session_started': {
          setActiveSession(event.data);
          scheduleAnalyticsRefresh(400);
          break;
        }
        case 'session_stopped': {
          setActiveSession((prev) => (prev?.id === event.data.id ? null : prev));
          scheduleAnalyticsRefresh(400);
          break;
        }
        default:
          break;
      }
    },
    [pushToast, scheduleAnalyticsRefresh],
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
        scheduleAnalyticsRefresh(250);
      }
    },
    [fetchInitialData, pushToast, scheduleAnalyticsRefresh],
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
          title:
            nextMode === 'FOCUS' ? 'Odak Modu Etkinleştirildi' : 'Oda Müsait Olarak İşaretlendi',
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

  const handleToggleModeVoid = useCallback(
    (mode: RoomMode) => {
      void handleToggleMode(mode);
    },
    [handleToggleMode],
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
        scheduleAnalyticsRefresh(300);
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
    [pushToast, scheduleAnalyticsRefresh],
  );

  const handleStopSession = useCallback(
    async (sessionId: number) => {
      setIsMutatingSession(true);
      try {
        const stopped = await apiClient.stopSession(sessionId);
        setActiveSession(null);
        scheduleAnalyticsRefresh(300);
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
    [pushToast, scheduleAnalyticsRefresh],
  );

  const handleExportCsv = useCallback(async () => {
    setIsExportingCsv(true);
    try {
      const { blob, filename } = await apiClient.exportAnalyticsCsv(rangeDays);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      pushToast({
        title: 'CSV Raporu İndirildi',
        description: `${filename} başarıyla kaydedildi.`,
        tone: 'success',
      });
    } catch (err) {
      const message = err instanceof ApiError ? err.detail : 'CSV dosyası indirilemedi.';
      pushToast({
        title: 'CSV Dışa Aktarma Hatası',
        description: message,
        tone: 'error',
      });
    } finally {
      setIsExportingCsv(false);
    }
  }, [pushToast, rangeDays]);

  const handleExportPdf = useCallback(() => {
    try {
      triggerPrintablePdfReport({
        rangeDays,
        summary,
        heatmap,
        recommendations,
        sessions,
      });
      pushToast({
        title: 'Yazdırılabilir PDF Raporu Hazır',
        description: 'Yazdırma penceresinden "PDF olarak kaydet" seçeneğini kullanabilirsiniz.',
        tone: 'info',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PDF raporu oluşturulamadı.';
      pushToast({
        title: 'PDF Rapor Hatası',
        description: message,
        tone: 'error',
      });
    }
  }, [heatmap, pushToast, rangeDays, recommendations, sessions, summary]);

  const handleExportCsvClick = useCallback(() => {
    void handleExportCsv();
  }, [handleExportCsv]);

  const handleOpenSimulator = useCallback(() => setIsSimulatorOpen(true), []);
  const handleCloseSimulator = useCallback(() => setIsSimulatorOpen(false), []);
  const handleSimulatedEvent = useCallback(() => {
    scheduleAnalyticsRefresh(600);
  }, [scheduleAnalyticsRefresh]);

  const showLive = activeView === 'all' || activeView === 'live';
  const showAnalytics = activeView === 'all' || activeView === 'analytics';

  return (
    <div className="min-h-screen">
      <TopNav
        wsStatus={wsStatus}
        reconnectAttempt={reconnectAttempt}
        activeView={activeView}
        isSimulatorMode={isSimulatorMode}
        onChangeView={setActiveView}
        onOpenSimulator={handleOpenSimulator}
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
              <AlertTriangle
                className="h-5 w-5 shrink-0"
                style={{ color: 'var(--status-warning)' }}
              />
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

        {showLive ? (
          <section aria-label="Canlı İzleme Paneli" className="space-y-6">
            <RoomStatusCard
              roomState={roomState}
              isLoading={isInitialLoading}
              isToggling={isTogglingMode}
              wsStatus={wsStatus}
              onToggleMode={handleToggleModeVoid}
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
          </section>
        ) : null}

        {showAnalytics ? (
          <section aria-label="İleri Analitik ve Raporlar" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <BarChart3 className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                    İleri Odak Analitiği
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Isı haritası, odak trendleri, akıllı öneriler ve seans raporları
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <div
                  className="inline-flex items-center gap-1 rounded-xl p-1"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    border: '1px solid var(--border-glass)',
                  }}
                >
                  <CalendarRange
                    className="ml-2 h-3.5 w-3.5"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  {RANGE_OPTIONS.map((days) => {
                    const active = rangeDays === days;
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setRangeDays(days)}
                        className="rounded-lg px-2.5 py-1 text-xs font-semibold transition-all"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'transparent',
                          color: active ? '#ffffff' : 'var(--text-secondary)',
                        }}
                      >
                        {days}G
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => void refreshAnalytics(false)}
                  disabled={isAnalyticsLoading}
                  title="Analitik verilerini yenile"
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-glass)',
                  }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isAnalyticsLoading ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Yenile</span>
                </button>
              </div>
            </div>

            <AnalyticsSummaryCards summary={summary} isLoading={isAnalyticsLoading} />

            <InterruptionHeatmapCard heatmap={heatmap} isLoading={isAnalyticsLoading} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <FocusTrendsCard
                  trends={trends}
                  period={trendPeriod}
                  isLoading={isAnalyticsLoading}
                  onPeriodChange={setTrendPeriod}
                />
              </div>
              <div className="lg:col-span-5">
                <SmartRecommendationsCard data={recommendations} isLoading={isAnalyticsLoading} />
              </div>
            </div>

            <SessionReportsTable
              sessions={sessions}
              isLoading={isAnalyticsLoading}
              isExportingCsv={isExportingCsv}
              onExportCsv={handleExportCsvClick}
              onExportPdf={handleExportPdf}
            />
          </section>
        ) : null}
      </main>

      <SimulatorDrawer
        isOpen={isSimulatorOpen}
        isSimulatorMode={isSimulatorMode}
        onClose={handleCloseSimulator}
        onSimulatedEvent={handleSimulatedEvent}
      />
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
