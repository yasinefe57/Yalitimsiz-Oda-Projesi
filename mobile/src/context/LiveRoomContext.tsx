import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as Haptics from 'expo-haptics';
import { useNotifications } from './NotificationsContext';
import { useServerConfig } from './ServerConfigContext';
import { useToast } from './ToastContext';
import { useOdakSocket } from '../hooks/useOdakSocket';
import { ApiError } from '../lib/apiClient';
import type {
  FocusSession,
  InterruptionLog,
  RoomMode,
  RoomState,
  SensorReading,
  WsConnectionStatus,
  WsServerEvent,
} from '../types/api';

export interface LiveRoomContextValue {
  roomState: RoomState | null;
  activeSession: FocusSession | null;
  latestSensor: SensorReading | null;
  interruptions: InterruptionLog[];
  loading: boolean;
  refreshing: boolean;
  togglingLed: boolean;
  mutatingSession: boolean;
  fetchError: string | null;
  wsStatus: WsConnectionStatus;
  reconnectAttempt: number;
  refreshAll: () => void;
  toggleMode: (nextMode: RoomMode) => Promise<void>;
  startSession: (targetMinutes: number) => Promise<void>;
  stopSession: (sessionId: number) => Promise<void>;
  reconnectNow: () => void;
}

const LiveRoomContext = createContext<LiveRoomContextValue | null>(null);

export function LiveRoomProvider({ children }: { children: React.ReactNode }) {
  const { config, isHydrated, apiClient } = useServerConfig();
  const { showToast } = useToast();
  const { notifyInterruptionIfNeeded } = useNotifications();

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [latestSensor, setLatestSensor] = useState<SensorReading | null>(null);
  const [interruptions, setInterruptions] = useState<InterruptionLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingLed, setTogglingLed] = useState(false);
  const [mutatingSession, setMutatingSession] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const isFocusModeRef = useRef(false);

  useEffect(() => {
    isFocusModeRef.current = roomState?.status === 'FOCUS' || Boolean(activeSession?.is_active);
  }, [activeSession?.is_active, roomState?.status]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadSnapshot = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      setFetchError(null);

      try {
        const [room, sessions, sensor, recentInterruptions] = await Promise.all([
          apiClient.getRoomState(),
          apiClient.listSessions({ activeOnly: true, limit: 1 }),
          apiClient.getLatestSensor(),
          apiClient.listInterruptions({ limit: 10 }),
        ]);

        if (!isMountedRef.current) return;
        setRoomState(room);
        setActiveSession(sessions[0] ?? null);
        setLatestSensor(sensor);
        setInterruptions(recentInterruptions);
      } catch (err) {
        if (!isMountedRef.current) return;
        const message =
          err instanceof ApiError
            ? err.detail
            : err instanceof Error
              ? err.message
              : 'Sunucuya bağlanılamadı.';
        setFetchError(message);
        if (!silent) {
          showToast({
            title: 'Veri Alınamadı',
            message,
            variant: 'error',
          });
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [apiClient, showToast],
  );

  useEffect(() => {
    if (!isHydrated) return;
    loadSnapshot(false);
  }, [isHydrated, loadSnapshot]);

  const handleWsEvent = useCallback(
    (event: WsServerEvent) => {
      switch (event.type) {
        case 'room_state_updated':
          setRoomState(event.data);
          break;
        case 'sensor_reading':
          setLatestSensor(event.data);
          break;
        case 'interruption_detected':
          setInterruptions((prev) => {
            if (prev.some((item) => item.id === event.data.id)) {
              return prev;
            }
            return [event.data, ...prev].slice(0, 15);
          });
          setActiveSession((prev) =>
            prev && prev.id === event.data.session_id
              ? { ...prev, interruption_count: prev.interruption_count + 1 }
              : prev,
          );
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          showToast({
            title:
              event.data.type === 'knock'
                ? 'Kapı Tıklaması Algılandı'
                : event.data.type === 'noise'
                  ? 'Yüksek Gürültü Uyarısı'
                  : 'Ortam Işığı Değişti',
            message: event.data.details ?? `Şiddet: ${event.data.severity}/5`,
            variant: 'warning',
          });
          void notifyInterruptionIfNeeded(event.data, isFocusModeRef.current);
          break;
        case 'session_started':
          setActiveSession(event.data);
          break;
        case 'session_stopped':
          setActiveSession((prev) => (prev?.id === event.data.id ? null : prev));
          break;
        default:
          break;
      }
    },
    [notifyInterruptionIfNeeded, showToast],
  );

  const {
    status: wsStatus,
    reconnectAttempt,
    reconnectNow,
  } = useOdakSocket({
    config,
    enabled: isHydrated,
    onEvent: handleWsEvent,
  });

  const refreshAll = useCallback(() => {
    setRefreshing(true);
    void loadSnapshot(true);
    if (wsStatus !== 'connected') {
      reconnectNow();
    }
  }, [loadSnapshot, reconnectNow, wsStatus]);

  const toggleMode = useCallback(
    async (nextMode: RoomMode) => {
      setTogglingLed(true);
      try {
        const updated = await apiClient.updateRoomState({
          status: nextMode,
          led_color: nextMode === 'FOCUS' ? 'RED' : 'GREEN',
        });
        if (!isMountedRef.current) return;
        setRoomState(updated);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        showToast({
          title: nextMode === 'FOCUS' ? 'Odak Modu Aktif' : 'Müsait Modu Aktif',
          message:
            nextMode === 'FOCUS'
              ? 'Kapı dışı LED KIRMIZI olarak güncellendi.'
              : 'Kapı dışı LED YEŞİL olarak güncellendi.',
          variant: 'success',
        });
      } catch (err) {
        if (!isMountedRef.current) return;
        const message = err instanceof ApiError ? err.detail : 'LED durumu güncellenemedi.';
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        showToast({
          title: 'Mod Değiştirilemedi',
          message,
          variant: 'error',
        });
      } finally {
        if (isMountedRef.current) {
          setTogglingLed(false);
        }
      }
    },
    [apiClient, showToast],
  );

  const startSession = useCallback(
    async (targetMinutes: number) => {
      setMutatingSession(true);
      try {
        const session = await apiClient.createSession({
          target_duration_minutes: targetMinutes,
          mode: 'pomodoro',
        });
        const updatedRoom = await apiClient.getRoomState();
        if (!isMountedRef.current) return;
        setActiveSession(session);
        setRoomState(updatedRoom);
        showToast({
          title: 'Odak Seansı Başladı',
          message: `${targetMinutes} dakikalık odak seansı aktif.`,
          variant: 'success',
        });
      } catch (err) {
        if (!isMountedRef.current) return;
        const message = err instanceof ApiError ? err.detail : 'Seans başlatılamadı.';
        showToast({
          title: 'Seans Hatası',
          message,
          variant: 'error',
        });
      } finally {
        if (isMountedRef.current) {
          setMutatingSession(false);
        }
      }
    },
    [apiClient, showToast],
  );

  const stopSession = useCallback(
    async (sessionId: number) => {
      setMutatingSession(true);
      try {
        await apiClient.stopSession(sessionId);
        const updatedRoom = await apiClient.getRoomState();
        if (!isMountedRef.current) return;
        setActiveSession(null);
        setRoomState(updatedRoom);
        showToast({
          title: 'Seans Tamamlandı',
          message: 'Odak seansı kaydedildi ve oda müsait moduna geçti.',
          variant: 'info',
        });
      } catch (err) {
        if (!isMountedRef.current) return;
        const message = err instanceof ApiError ? err.detail : 'Seans durdurulamadı.';
        showToast({
          title: 'Seans Durdurulamadı',
          message,
          variant: 'error',
        });
      } finally {
        if (isMountedRef.current) {
          setMutatingSession(false);
        }
      }
    },
    [apiClient, showToast],
  );

  const value = useMemo<LiveRoomContextValue>(
    () => ({
      roomState,
      activeSession,
      latestSensor,
      interruptions,
      loading,
      refreshing,
      togglingLed,
      mutatingSession,
      fetchError,
      wsStatus,
      reconnectAttempt,
      refreshAll,
      toggleMode,
      startSession,
      stopSession,
      reconnectNow,
    }),
    [
      roomState,
      activeSession,
      latestSensor,
      interruptions,
      loading,
      refreshing,
      togglingLed,
      mutatingSession,
      fetchError,
      wsStatus,
      reconnectAttempt,
      refreshAll,
      toggleMode,
      startSession,
      stopSession,
      reconnectNow,
    ],
  );

  return <LiveRoomContext.Provider value={value}>{children}</LiveRoomContext.Provider>;
}

export function useLiveRoom(): LiveRoomContextValue {
  const ctx = useContext(LiveRoomContext);
  if (!ctx) {
    throw new Error('useLiveRoom must be used within a LiveRoomProvider');
  }
  return ctx;
}
