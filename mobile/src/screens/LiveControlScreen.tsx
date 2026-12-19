import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { RefreshCw, Settings, WifiOff } from 'lucide-react-native';
import { InterruptionAlertList } from '../components/control/InterruptionAlertList';
import { LedModeToggleCard } from '../components/control/LedModeToggleCard';
import { SensorBadgesRow } from '../components/control/SensorBadgesRow';
import { SessionTimerCard } from '../components/control/SessionTimerCard';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { useServerConfig } from '../context/ServerConfigContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useOdakSocket } from '../hooks/useOdakSocket';
import { ApiError } from '../lib/apiClient';
import { RADIUS } from '../theme/tokens';
import type {
  FocusSession,
  InterruptionLog,
  RoomMode,
  RoomState,
  SensorReading,
  WsConnectionStatus,
  WsServerEvent,
} from '../types/api';

interface LiveControlScreenProps {
  onOpenSettings: () => void;
  onSocketStatusChange?: (status: WsConnectionStatus) => void;
}

export function LiveControlScreen({
  onOpenSettings,
  onSocketStatusChange,
}: LiveControlScreenProps) {
  const { palette } = useTheme();
  const { config, isHydrated, apiClient } = useServerConfig();
  const { showToast } = useToast();

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [latestSensor, setLatestSensor] = useState<SensorReading | null>(null);
  const [interruptions, setInterruptions] = useState<InterruptionLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingLed, setTogglingLed] = useState(false);
  const [mutatingSession, setMutatingSession] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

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

        setRoomState(room);
        setActiveSession(sessions[0] ?? null);
        setLatestSensor(sensor);
        setInterruptions(recentInterruptions);
      } catch (err) {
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
        setLoading(false);
        setRefreshing(false);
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
    [showToast],
  );

  const { status: wsStatus, reconnectAttempt, reconnectNow } = useOdakSocket({
    config,
    enabled: isHydrated,
    onEvent: handleWsEvent,
    onStatusChange: onSocketStatusChange,
  });

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadSnapshot(true);
    if (wsStatus !== 'connected') {
      reconnectNow();
    }
  }, [loadSnapshot, reconnectNow, wsStatus]);

  const handleToggleMode = useCallback(
    async (nextMode: RoomMode) => {
      setTogglingLed(true);
      try {
        const updated = await apiClient.updateRoomState({
          status: nextMode,
          led_color: nextMode === 'FOCUS' ? 'RED' : 'GREEN',
        });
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
        const message = err instanceof ApiError ? err.detail : 'LED durumu güncellenemedi.';
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        showToast({
          title: 'Mod Değiştirilemedi',
          message,
          variant: 'error',
        });
      } finally {
        setTogglingLed(false);
      }
    },
    [apiClient, showToast],
  );

  const handleStartSession = useCallback(
    async (targetMinutes: number) => {
      setMutatingSession(true);
      try {
        const session = await apiClient.createSession({
          target_duration_minutes: targetMinutes,
          mode: 'pomodoro',
        });
        setActiveSession(session);
        const updatedRoom = await apiClient.getRoomState();
        setRoomState(updatedRoom);
        showToast({
          title: 'Odak Seansı Başladı',
          message: `${targetMinutes} dakikalık odak seansı aktif.`,
          variant: 'success',
        });
      } catch (err) {
        const message = err instanceof ApiError ? err.detail : 'Seans başlatılamadı.';
        showToast({
          title: 'Seans Hatası',
          message,
          variant: 'error',
        });
      } finally {
        setMutatingSession(false);
      }
    },
    [apiClient, showToast],
  );

  const handleStopSession = useCallback(
    async (sessionId: number) => {
      setMutatingSession(true);
      try {
        await apiClient.stopSession(sessionId);
        setActiveSession(null);
        const updatedRoom = await apiClient.getRoomState();
        setRoomState(updatedRoom);
        showToast({
          title: 'Seans Tamamlandı',
          message: 'Odak seansı kaydedildi ve oda müsait moduna geçti.',
          variant: 'info',
        });
      } catch (err) {
        const message = err instanceof ApiError ? err.detail : 'Seans durdurulamadı.';
        showToast({
          title: 'Seans Durdurulamadı',
          message,
          variant: 'error',
        });
      } finally {
        setMutatingSession(false);
      }
    },
    [apiClient, showToast],
  );

  const showOfflineBanner = wsStatus === 'reconnecting' || wsStatus === 'disconnected' || !!fetchError;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={palette.accent}
        />
      }
    >
      {showOfflineBanner ? (
        <GlassCard accentBorderColor={palette.statusWarning} style={styles.bannerCard}>
          <View style={styles.bannerRow}>
            <WifiOff size={18} color={palette.statusWarning} />
            <View style={styles.bannerTextWrap}>
              <Text style={[styles.bannerTitle, { color: palette.textPrimary }]}>
                {wsStatus === 'reconnecting'
                  ? `Yeniden bağlanılıyor (deneme #${reconnectAttempt})...`
                  : 'Sunucu bağlantısı çevrimdışı'}
              </Text>
              <Text style={[styles.bannerSub, { color: palette.textSecondary }]} numberOfLines={2}>
                {fetchError ?? `Hedef: ${config.serverUrl}`}
              </Text>
            </View>
          </View>
          <View style={styles.bannerActions}>
            <Pressable
              onPress={() => {
                reconnectNow();
                loadSnapshot(true);
              }}
              style={[
                styles.bannerBtn,
                { backgroundColor: palette.accentSoft, borderColor: palette.accent },
              ]}
            >
              <RefreshCw size={13} color={palette.accent} />
              <Text style={[styles.bannerBtnText, { color: palette.accent }]}>Yenile</Text>
            </Pressable>
            <Pressable
              onPress={onOpenSettings}
              style={[
                styles.bannerBtn,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
              ]}
            >
              <Settings size={13} color={palette.textSecondary} />
              <Text style={[styles.bannerBtnText, { color: palette.textSecondary }]}>
                Sunucu Ayarları
              </Text>
            </Pressable>
          </View>
        </GlassCard>
      ) : null}

      {!loading && !roomState && fetchError ? (
        <GlassCard>
          <EmptyState
            icon={<WifiOff size={24} color={palette.statusFocus} />}
            title="Backend Sunucusuna Ulaşılamıyor"
            description="Yerel Wi-Fi IP adresini ve API anahtarını doğrulamak için Sunucu Ayarları ekranını açın."
            actionLabel="Sunucu Ayarlarına Git"
            onAction={onOpenSettings}
          />
        </GlassCard>
      ) : (
        <>
          <LedModeToggleCard
            roomState={roomState}
            loading={loading}
            toggling={togglingLed}
            disabled={!roomState && !!fetchError}
            onToggleMode={handleToggleMode}
          />

          <SessionTimerCard
            activeSession={activeSession}
            loading={loading}
            mutating={mutatingSession}
            disabled={!roomState && !!fetchError}
            onStartSession={handleStartSession}
            onStopSession={handleStopSession}
          />

          <SensorBadgesRow reading={latestSensor} loading={loading} />

          <InterruptionAlertList interruptions={interruptions} loading={loading} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  bannerCard: {
    gap: 10,
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerTextWrap: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  bannerSub: {
    fontSize: 12,
    lineHeight: 16,
  },
  bannerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  bannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  bannerBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
