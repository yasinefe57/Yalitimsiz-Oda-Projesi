import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bell, RefreshCw, Settings, WifiOff } from 'lucide-react-native';
import { InterruptionAlertList } from '../components/control/InterruptionAlertList';
import { LedModeToggleCard } from '../components/control/LedModeToggleCard';
import { SensorBadgesRow } from '../components/control/SensorBadgesRow';
import { SessionTimerCard } from '../components/control/SessionTimerCard';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { useLiveRoom } from '../context/LiveRoomContext';
import { useNotifications } from '../context/NotificationsContext';
import { useServerConfig } from '../context/ServerConfigContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { RADIUS } from '../theme/tokens';

interface LiveControlScreenProps {
  onOpenSettings: () => void;
}

export const LiveControlScreen = React.memo(function LiveControlScreen({
  onOpenSettings,
}: LiveControlScreenProps) {
  const { palette } = useTheme();
  const { config } = useServerConfig();
  const { showToast } = useToast();
  const { permissionStatus, requestPermissions } = useNotifications();
  const {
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
  } = useLiveRoom();

  const showOfflineBanner =
    wsStatus === 'reconnecting' || wsStatus === 'disconnected' || !!fetchError;
  const showPermissionPrompt = permissionStatus === 'undetermined';

  const handleEnableNotifications = async () => {
    const status = await requestPermissions();
    if (status === 'granted') {
      showToast({
        title: 'Bildirimler Aktif',
        message: 'Odak modundayken kapı tıklaması ve yüksek kesintilerde uyarı alacaksınız.',
        variant: 'success',
      });
    } else if (status === 'denied') {
      showToast({
        title: 'Bildirim İzni Reddedildi',
        message: 'Cihaz ayarlarından OdakGuard bildirim iznini sonradan açabilirsiniz.',
        variant: 'warning',
      });
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refreshAll}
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
              onPress={refreshAll}
              accessibilityRole="button"
              accessibilityLabel="Bağlantıyı yenile"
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
              accessibilityRole="button"
              accessibilityLabel="Sunucu ayarlarını aç"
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

      {showPermissionPrompt ? (
        <GlassCard accentBorderColor={palette.accent} style={styles.bannerCard}>
          <View style={styles.bannerRow}>
            <Bell size={18} color={palette.accent} />
            <View style={styles.bannerTextWrap}>
              <Text style={[styles.bannerTitle, { color: palette.textPrimary }]}>
                Anlık Kesinti Bildirimlerini Açın
              </Text>
              <Text style={[styles.bannerSub, { color: palette.textSecondary }]}>
                Odak modunda kapı tıklaması veya yüksek gürültü algılandığında anında haberdar olun.
              </Text>
            </View>
          </View>
          <View style={styles.bannerActions}>
            <Pressable
              onPress={() => {
                void handleEnableNotifications();
              }}
              accessibilityRole="button"
              accessibilityLabel="Bildirimlere izin ver"
              style={[
                styles.bannerBtn,
                { backgroundColor: palette.accent, borderColor: palette.accent },
              ]}
            >
              <Bell size={13} color="#FFFFFF" />
              <Text style={[styles.bannerBtnText, { color: '#FFFFFF' }]}>İzin Ver</Text>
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
            onToggleMode={toggleMode}
          />

          <SessionTimerCard
            activeSession={activeSession}
            loading={loading}
            mutating={mutatingSession}
            disabled={!roomState && !!fetchError}
            onStartSession={startSession}
            onStopSession={stopSession}
          />

          <SensorBadgesRow reading={latestSensor} loading={loading} />

          <InterruptionAlertList interruptions={interruptions} loading={loading} />
        </>
      )}
    </ScrollView>
  );
});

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
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
  },
  bannerBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
