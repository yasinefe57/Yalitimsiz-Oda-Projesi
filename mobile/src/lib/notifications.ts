import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { InterruptionLog } from '../types/api';

export const INTERRUPTION_CHANNEL_ID = 'odakguard-interruptions';
export const HIGH_SEVERITY_THRESHOLD = 4;

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

let handlerConfigured = false;
let channelConfigured = false;

/**
 * Configures foreground notification behavior once at startup.
 */
export function configureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') {
    return;
  }
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Creates the high-priority Android notification channel for interruption alerts.
 */
export async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android' || channelConfigured) {
    return;
  }

  await Notifications.setNotificationChannelAsync(INTERRUPTION_CHANNEL_ID, {
    name: 'Odak Kesinti Uyarıları',
    description: 'Odak modundayken kapı tıklaması veya yüksek dikkat kesintisi bildirimleri',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 220, 120, 220],
    lightColor: '#F43F5E',
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    enableVibrate: true,
    enableLights: true,
    sound: 'default',
  });
  channelConfigured = true;
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  if (Platform.OS === 'web') {
    return 'unsupported';
  }
  try {
    const perms = await Notifications.getPermissionsAsync();
    if (perms.granted) return 'granted';
    if (perms.status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'unsupported';
  }
}

export async function requestNotificationPermissions(): Promise<NotificationPermissionState> {
  if (Platform.OS === 'web') {
    return 'unsupported';
  }
  try {
    await ensureAndroidNotificationChannel();
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) {
      return 'granted';
    }
    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowSound: true,
        allowBadge: false,
      },
    });
    if (requested.granted) return 'granted';
    return requested.status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'unsupported';
  }
}

/**
 * Returns true when an interruption should trigger an instant local notification
 * during FOCUS mode (any door knock or high-severity interruption >= 4).
 */
export function shouldNotifyForInterruption(
  interruption: InterruptionLog,
  isFocusMode: boolean,
): boolean {
  if (!isFocusMode) {
    return false;
  }
  return interruption.type === 'knock' || interruption.severity >= HIGH_SEVERITY_THRESHOLD;
}

function buildInterruptionNotificationCopy(interruption: InterruptionLog): {
  title: string;
  body: string;
} {
  if (interruption.type === 'knock') {
    return {
      title: 'Kapı Tıklaması Algılandı',
      body:
        interruption.details ??
        `Odak modundayken kapı tıklaması tespit edildi (Şiddet: ${interruption.severity}/5).`,
    };
  }
  if (interruption.type === 'noise') {
    return {
      title: 'Yüksek Gürültü Kesintisi',
      body:
        interruption.details ??
        `Ortam gürültüsü odak eşiğini aştı (Şiddet: ${interruption.severity}/5).`,
    };
  }
  return {
    title: 'Ani Ortam Işığı Değişimi',
    body:
      interruption.details ??
      `Odak modunda ani ışık değişimi algılandı (Şiddet: ${interruption.severity}/5).`,
  };
}

export async function triggerInterruptionNotification(
  interruption: InterruptionLog,
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    await ensureAndroidNotificationChannel();
    const { title, body } = buildInterruptionNotificationCopy(interruption);
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: {
          interruptionId: interruption.id,
          type: interruption.type,
          severity: interruption.severity,
        },
        ...(Platform.OS === 'android' ? { channelId: INTERRUPTION_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function triggerTestLocalNotification(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    await ensureAndroidNotificationChannel();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'OdakGuard Bildirim Testi',
        body: 'Yerel kesinti bildirim kanalı Android/iOS cihazınızda aktif ve hazır.',
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: { test: true },
        ...(Platform.OS === 'android' ? { channelId: INTERRUPTION_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
