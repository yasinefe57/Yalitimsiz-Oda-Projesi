import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  Palette,
  Radio,
  RotateCcw,
  Save,
  Server,
  ShieldAlert,
  Sun,
  Wifi,
} from 'lucide-react-native';
import { GlassCard } from '../components/ui/GlassCard';
import { StatusBadge, type StatusTone } from '../components/ui/StatusBadge';
import { useNotifications } from '../context/NotificationsContext';
import { useServerConfig } from '../context/ServerConfigContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { createApiClient } from '../lib/apiClient';
import { buildWebSocketUrl, isValidServerUrl, normalizeServerUrl } from '../lib/serverUrl';
import { RADIUS } from '../theme/tokens';
import type { ConnectionTestResult } from '../types/api';

const PRESET_URLS = [
  { label: 'Yerel Ağ (192.168.1.100)', value: 'http://192.168.1.100:8000' },
  { label: 'Android Emülatör', value: 'http://10.0.2.2:8000' },
  { label: 'Localhost', value: 'http://127.0.0.1:8000' },
];

interface ServerSettingsScreenProps {
  onConnected?: () => void;
}

export const ServerSettingsScreen = React.memo(function ServerSettingsScreen({
  onConnected,
}: ServerSettingsScreenProps) {
  const { palette, mode, setMode } = useTheme();
  const { config, saveConfig, resetConfig } = useServerConfig();
  const {
    enabled: notificationsEnabled,
    permissionStatus,
    requestPermissions,
    setEnabled: setNotificationsEnabled,
    sendTestNotification,
  } = useNotifications();
  const { showToast } = useToast();

  const [serverUrl, setServerUrl] = useState(config.serverUrl);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [wsToken, setWsToken] = useState(config.wsToken);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showWsToken, setShowWsToken] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  useEffect(() => {
    setServerUrl(config.serverUrl);
    setApiKey(config.apiKey);
    setWsToken(config.wsToken);
  }, [config.apiKey, config.serverUrl, config.wsToken]);

  const normalizedPreview = normalizeServerUrl(serverUrl);
  const urlValid = isValidServerUrl(serverUrl);

  const handleTestConnection = useCallback(async () => {
    if (!isValidServerUrl(serverUrl)) {
      showToast({
        title: 'Geçersiz Sunucu Adresi',
        message: 'Örnek format: http://192.168.1.100:8000',
        variant: 'error',
      });
      return;
    }

    setTesting(true);
    setTestResult(null);

    try {
      const probeClient = createApiClient({
        serverUrl: normalizeServerUrl(serverUrl),
        apiKey: apiKey.trim(),
        wsToken: wsToken.trim(),
      });
      const result = await probeClient.testConnection();
      setTestResult(result);

      if (result.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        showToast({
          title: 'Bağlantı Doğrulandı',
          message: `Backend erişilebilir (${result.latencyMs} ms).`,
          variant: 'success',
        });
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        showToast({
          title: 'Bağlantı Hatası',
          message: result.errorMessage ?? 'Sunucuya erişilemedi.',
          variant: 'error',
        });
      }
    } finally {
      setTesting(false);
    }
  }, [apiKey, serverUrl, showToast, wsToken]);

  const handleSave = useCallback(async () => {
    if (!isValidServerUrl(serverUrl)) {
      showToast({
        title: 'Geçersiz Sunucu Adresi',
        message: 'Lütfen geçerli bir IP veya alan adı girin.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      await saveConfig({
        serverUrl: normalizeServerUrl(serverUrl),
        apiKey: apiKey.trim(),
        wsToken: wsToken.trim(),
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      showToast({
        title: 'Ayarlar Kaydedildi',
        message: 'Canlı bağlantı yeni sunucu adresiyle yenileniyor.',
        variant: 'success',
      });
      onConnected?.();
    } catch {
      showToast({
        title: 'Kayıt Başarısız',
        message: 'Ayarlar yerel depolamaya yazılamadı.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  }, [apiKey, onConnected, saveConfig, serverUrl, showToast, wsToken]);

  const handleReset = useCallback(async () => {
    await resetConfig();
    setTestResult(null);
    showToast({
      title: 'Varsayılanlara Dönüldü',
      message: 'Örnek yerel sunucu yapılandırması geri yüklendi.',
      variant: 'info',
    });
  }, [resetConfig, showToast]);

  const handleToggleNotifications = useCallback(
    async (next: boolean) => {
      Haptics.selectionAsync().catch(() => {});
      await setNotificationsEnabled(next);
    },
    [setNotificationsEnabled],
  );

  const handleSendTestNotification = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const sent = await sendTestNotification();
    if (sent) {
      showToast({
        title: 'Test Bildirimi Gönderildi',
        message: 'Android/iOS bildirim tepsisini kontrol edin.',
        variant: 'success',
      });
    } else {
      showToast({
        title: 'Bildirim Gönderilemedi',
        message: 'Bildirim izni verilmedi veya cihaz desteklemiyor.',
        variant: 'warning',
      });
    }
  }, [sendTestNotification, showToast]);

  const permBadge: { label: string; tone: StatusTone } =
    permissionStatus === 'granted'
      ? { label: 'İZİN VERİLDİ', tone: 'available' }
      : permissionStatus === 'denied'
        ? { label: 'REDDEDİLDİ', tone: 'focus' }
        : permissionStatus === 'unsupported'
          ? { label: 'DESTEKSİZ', tone: 'neutral' }
          : { label: 'İZİN BEKLİYOR', tone: 'warning' };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.flex}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <StatusBadge label="YEREL AĞ YAPILANDIRMASI" tone="accent" compact />
          <Text style={[styles.heading, { color: palette.textPrimary }]}>Yerel Sunucu Ayarları</Text>
          <Text style={[styles.subheading, { color: palette.textSecondary }]}>
            Aynı Wi-Fi ağındaki OdakGuard FastAPI sunucusunun IP/Port bilgisini ve güvenlik
            anahtarlarını yapılandırın.
          </Text>
        </View>

        <GlassCard style={styles.cardGap}>
          <View style={styles.sectionHeader}>
            <Server size={18} color={palette.accent} />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              Backend Adresi (IP & Port)
            </Text>
          </View>

          <TextInput
            value={serverUrl}
            onChangeText={(text) => {
              setServerUrl(text);
              setTestResult(null);
            }}
            placeholder="http://192.168.1.100:8000"
            placeholderTextColor={palette.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[
              styles.input,
              {
                backgroundColor: palette.inputBg,
                borderColor: urlValid ? palette.borderGlassStrong : palette.statusFocus,
                color: palette.textPrimary,
              },
            ]}
          />

          <View style={styles.presetRow}>
            {PRESET_URLS.map((preset) => (
              <Pressable
                key={preset.value}
                onPress={() => {
                  setServerUrl(preset.value);
                  setTestResult(null);
                }}
                style={({ pressed }) => [
                  styles.presetChip,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor:
                      normalizedPreview === preset.value ? palette.accent : palette.borderGlass,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetText,
                    {
                      color:
                        normalizedPreview === preset.value ? palette.accent : palette.textSecondary,
                    },
                  ]}
                >
                  {preset.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {urlValid ? (
            <View
              style={[
                styles.previewBox,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
              ]}
            >
              <Text style={[styles.previewLabel, { color: palette.textMuted }]}>
                WebSocket Hedefi
              </Text>
              <Text style={[styles.previewValue, { color: palette.textSecondary }]} numberOfLines={1}>
                {buildWebSocketUrl(normalizedPreview, wsToken ? '•••' : '')}
              </Text>
            </View>
          ) : (
            <Text style={[styles.validationError, { color: palette.statusFocus }]}>
              Geçerli bir adres girin (örn. http://192.168.1.100:8000).
            </Text>
          )}
        </GlassCard>

        <GlassCard style={styles.cardGap}>
          <View style={styles.sectionHeader}>
            <KeyRound size={18} color={palette.statusWarning} />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              Güvenlik Anahtarları
            </Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              REST API Key (X-API-Key)
            </Text>
            <View style={styles.secretRow}>
              <TextInput
                value={apiKey}
                onChangeText={setApiKey}
                placeholder="odakguard-local-dev-key-change-me"
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry={!showApiKey}
                style={[
                  styles.input,
                  styles.secretInput,
                  {
                    backgroundColor: palette.inputBg,
                    borderColor: palette.borderGlassStrong,
                    color: palette.textPrimary,
                  },
                ]}
              />
              <Pressable
                onPress={() => setShowApiKey((prev) => !prev)}
                style={[
                  styles.eyeButton,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
                ]}
                accessibilityLabel="API anahtarını göster veya gizle"
              >
                {showApiKey ? (
                  <EyeOff size={18} color={palette.textSecondary} />
                ) : (
                  <Eye size={18} color={palette.textSecondary} />
                )}
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              WebSocket Token
            </Text>
            <View style={styles.secretRow}>
              <TextInput
                value={wsToken}
                onChangeText={setWsToken}
                placeholder="odakguard-ws-dev-token-change-me"
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry={!showWsToken}
                style={[
                  styles.input,
                  styles.secretInput,
                  {
                    backgroundColor: palette.inputBg,
                    borderColor: palette.borderGlassStrong,
                    color: palette.textPrimary,
                  },
                ]}
              />
              <Pressable
                onPress={() => setShowWsToken((prev) => !prev)}
                style={[
                  styles.eyeButton,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
                ]}
                accessibilityLabel="WebSocket token göster veya gizle"
              >
                {showWsToken ? (
                  <EyeOff size={18} color={palette.textSecondary} />
                ) : (
                  <Eye size={18} color={palette.textSecondary} />
                )}
              </Pressable>
            </View>
          </View>
        </GlassCard>

        {testResult ? (
          <GlassCard
            accentBorderColor={testResult.ok ? palette.statusAvailable : palette.statusFocus}
            style={styles.cardGap}
          >
            <View style={styles.resultHeader}>
              {testResult.ok ? (
                <CheckCircle2 size={20} color={palette.statusAvailable} />
              ) : (
                <ShieldAlert size={20} color={palette.statusFocus} />
              )}
              <Text
                style={[
                  styles.resultTitle,
                  { color: testResult.ok ? palette.statusAvailable : palette.statusFocus },
                ]}
              >
                {testResult.ok ? 'Bağlantı Başarılı' : 'Bağlantı Başarısız'}
              </Text>
              <StatusBadge
                label={`${testResult.latencyMs} ms`}
                tone={testResult.ok ? 'available' : 'focus'}
                dot={false}
                compact
              />
            </View>

            {testResult.ok ? (
              <View style={styles.resultGrid}>
                <Text style={[styles.resultMeta, { color: palette.textSecondary }]}>
                  Sürüm: {testResult.health?.version ?? '1.0'} · Donanım:{' '}
                  {testResult.health?.hardware_mode ?? 'simulator'}
                </Text>
                <Text style={[styles.resultMeta, { color: palette.textSecondary }]}>
                  Mevcut Oda Modu:{' '}
                  {testResult.roomState?.status === 'FOCUS' ? 'ODAK MODU (Kırmızı)' : 'MÜSAİT (Yeşil)'}
                </Text>
              </View>
            ) : (
              <Text style={[styles.resultMeta, { color: palette.textSecondary }]}>
                {testResult.errorMessage}
              </Text>
            )}
          </GlassCard>
        ) : null}

        <View style={styles.actionsColumn}>
          <Pressable
            onPress={handleTestConnection}
            disabled={testing}
            style={({ pressed }) => [
              styles.secondaryButton,
              {
                backgroundColor: palette.accentSoft,
                borderColor: palette.accent,
                opacity: pressed || testing ? 0.75 : 1,
              },
            ]}
          >
            {testing ? (
              <ActivityIndicator size="small" color={palette.accent} />
            ) : (
              <Wifi size={18} color={palette.accent} />
            )}
            <Text style={[styles.secondaryButtonText, { color: palette.accent }]}>
              {testing ? 'Doğrulanıyor...' : 'Bağlantıyı Doğrula'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleSave}
            disabled={saving || !urlValid}
            style={({ pressed }) => [
              styles.primaryButton,
              {
                backgroundColor: palette.accent,
                opacity: pressed || saving || !urlValid ? 0.75 : 1,
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Save size={18} color="#FFFFFF" />
            )}
            <Text style={styles.primaryButtonText}>
              {saving ? 'Kaydediliyor...' : 'Kaydet ve Bağlan'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleReset}
            style={({ pressed }) => [
              styles.ghostButton,
              { borderColor: palette.borderGlass, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <RotateCcw size={15} color={palette.textSecondary} />
            <Text style={[styles.ghostButtonText, { color: palette.textSecondary }]}>
              Varsayılanlara Sıfırla
            </Text>
          </Pressable>
        </View>

        <GlassCard style={styles.cardGap}>
          <View style={styles.prefHeaderRow}>
            <View style={styles.sectionHeader}>
              <Bell size={18} color={palette.statusFocus} />
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                Kesinti Bildirimleri
              </Text>
            </View>
            <StatusBadge label={permBadge.label} tone={permBadge.tone} compact />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
                Odak Modu Anlık Uyarıları
              </Text>
              <Text style={[styles.switchDesc, { color: palette.textSecondary }]}>
                Kapı tıklaması veya yüksek şiddetli kesintilerde yerel bildirim gönder.
              </Text>
            </View>
            <Switch
              value={notificationsEnabled && permissionStatus === 'granted'}
              onValueChange={(val) => {
                void handleToggleNotifications(val);
              }}
              trackColor={{ false: palette.surfaceElevated, true: palette.accentSoft }}
              thumbColor={
                notificationsEnabled && permissionStatus === 'granted'
                  ? palette.accent
                  : palette.textMuted
              }
              accessibilityLabel="Odak modu yerel bildirimlerini aç veya kapat"
            />
          </View>

          <View style={styles.notifActionsRow}>
            {permissionStatus !== 'granted' && permissionStatus !== 'unsupported' ? (
              <Pressable
                onPress={() => {
                  void requestPermissions();
                }}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.smallActionBtn,
                  {
                    backgroundColor: palette.accentSoft,
                    borderColor: palette.accent,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Bell size={14} color={palette.accent} />
                <Text style={[styles.smallActionText, { color: palette.accent }]}>İzin İste</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => {
                void handleSendTestNotification();
              }}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.smallActionBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderGlassStrong,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <BellRing size={14} color={palette.textPrimary} />
              <Text style={[styles.smallActionText, { color: palette.textPrimary }]}>
                Test Bildirimi Gönder
              </Text>
            </Pressable>
          </View>
        </GlassCard>

        <GlassCard style={styles.cardGap}>
          <View style={styles.sectionHeader}>
            <Palette size={18} color={palette.accent} />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              Görünüm Teması
            </Text>
          </View>

          <View style={styles.themeSelectorRow}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setMode('dark');
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === 'dark' }}
              style={[
                styles.themeOption,
                {
                  backgroundColor:
                    mode === 'dark' ? palette.accentSoft : palette.surfaceElevated,
                  borderColor: mode === 'dark' ? palette.accent : palette.borderGlass,
                },
              ]}
            >
              <Moon size={16} color={mode === 'dark' ? palette.accent : palette.textSecondary} />
              <Text
                style={[
                  styles.themeOptionLabel,
                  { color: mode === 'dark' ? palette.accent : palette.textSecondary },
                ]}
              >
                Focus Dark
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setMode('light');
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === 'light' }}
              style={[
                styles.themeOption,
                {
                  backgroundColor:
                    mode === 'light' ? palette.accentSoft : palette.surfaceElevated,
                  borderColor: mode === 'light' ? palette.accent : palette.borderGlass,
                },
              ]}
            >
              <Sun size={16} color={mode === 'light' ? palette.accent : palette.textSecondary} />
              <Text
                style={[
                  styles.themeOptionLabel,
                  { color: mode === 'light' ? palette.accent : palette.textSecondary },
                ]}
              >
                Daylight
              </Text>
            </Pressable>
          </View>
        </GlassCard>

        <GlassCard elevated style={styles.tipCard}>
          <View style={styles.sectionHeader}>
            <Radio size={16} color={palette.statusAvailable} />
            <Text style={[styles.tipTitle, { color: palette.textPrimary }]}>
              Yerel Wi-Fi İpucu
            </Text>
          </View>
          <Text style={[styles.tipBody, { color: palette.textSecondary }]}>
            Bilgisayarınızda backend sunucusunu `uvicorn app.main:app --host 0.0.0.0 --port 8000`
            komutuyla başlatın ve telefonunuzu aynı Wi-Fi ağına bağlayın.
          </Text>
        </GlassCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  headerBlock: {
    gap: 6,
    marginBottom: 4,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 13,
    lineHeight: 19,
  },
  cardGap: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '500',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  previewLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  previewValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  validationError: {
    fontSize: 12,
    fontWeight: '600',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  secretRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  secretInput: {
    flex: 1,
  },
  eyeButton: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  resultGrid: {
    gap: 4,
  },
  resultMeta: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionsColumn: {
    gap: 10,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  ghostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
  },
  ghostButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  tipCard: {
    gap: 6,
  },
  tipTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  tipBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  prefHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  switchDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  notifActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 42,
  },
  smallActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  themeSelectorRow: {
    flexDirection: 'row',
    gap: 10,
  },
  themeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    minHeight: 48,
  },
  themeOptionLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
});
