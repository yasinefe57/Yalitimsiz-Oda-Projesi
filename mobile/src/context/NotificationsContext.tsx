import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  configureNotificationHandler,
  ensureAndroidNotificationChannel,
  getNotificationPermissionState,
  requestNotificationPermissions,
  shouldNotifyForInterruption,
  triggerInterruptionNotification,
  triggerTestLocalNotification,
  type NotificationPermissionState,
} from '../lib/notifications';
import type { InterruptionLog } from '../types/api';

const PREF_STORAGE_KEY = 'odakguard:notifications_enabled';
const MAX_TRACKED_IDS = 120;

export interface NotificationsContextValue {
  enabled: boolean;
  permissionStatus: NotificationPermissionState;
  requestPermissions: () => Promise<NotificationPermissionState>;
  setEnabled: (next: boolean) => Promise<void>;
  notifyInterruptionIfNeeded: (interruption: InterruptionLog, isFocusMode: boolean) => Promise<boolean>;
  sendTestNotification: () => Promise<boolean>;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabledState] = useState<boolean>(true);
  const [permissionStatus, setPermissionStatus] =
    useState<NotificationPermissionState>('undetermined');

  const enabledRef = useRef(enabled);
  const permissionRef = useRef(permissionStatus);
  const notifiedIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    permissionRef.current = permissionStatus;
  }, [permissionStatus]);

  useEffect(() => {
    let active = true;
    configureNotificationHandler();

    void (async () => {
      try {
        await ensureAndroidNotificationChannel();
        const [savedPref, perm] = await Promise.all([
          AsyncStorage.getItem(PREF_STORAGE_KEY),
          getNotificationPermissionState(),
        ]);
        if (!active) return;
        if (savedPref === 'true' || savedPref === 'false') {
          setEnabledState(savedPref === 'true');
        }
        setPermissionStatus(perm);
      } catch {
        // Ignore initialization failure on unsupported platforms
      }
    })();

    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        getNotificationPermissionState()
          .then((perm) => {
            if (active) setPermissionStatus(perm);
          })
          .catch(() => {});
      }
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const requestPermissions = useCallback(async (): Promise<NotificationPermissionState> => {
    const status = await requestNotificationPermissions();
    setPermissionStatus(status);
    return status;
  }, []);

  const setEnabled = useCallback(
    async (next: boolean) => {
      if (next && permissionRef.current !== 'granted') {
        const status = await requestPermissions();
        if (status !== 'granted') {
          setEnabledState(false);
          AsyncStorage.setItem(PREF_STORAGE_KEY, 'false').catch(() => {});
          return;
        }
      }
      setEnabledState(next);
      AsyncStorage.setItem(PREF_STORAGE_KEY, String(next)).catch(() => {});
    },
    [requestPermissions],
  );

  const notifyInterruptionIfNeeded = useCallback(
    async (interruption: InterruptionLog, isFocusMode: boolean): Promise<boolean> => {
      if (!enabledRef.current || permissionRef.current !== 'granted') {
        return false;
      }
      if (!shouldNotifyForInterruption(interruption, isFocusMode)) {
        return false;
      }
      if (notifiedIdsRef.current.has(interruption.id)) {
        return false;
      }

      if (notifiedIdsRef.current.size >= MAX_TRACKED_IDS) {
        const firstKey = notifiedIdsRef.current.values().next().value;
        if (firstKey !== undefined) {
          notifiedIdsRef.current.delete(firstKey);
        }
      }
      notifiedIdsRef.current.add(interruption.id);

      return triggerInterruptionNotification(interruption);
    },
    [],
  );

  const sendTestNotification = useCallback(async (): Promise<boolean> => {
    if (permissionRef.current !== 'granted') {
      const status = await requestPermissions();
      if (status !== 'granted') {
        return false;
      }
    }
    return triggerTestLocalNotification();
  }, [requestPermissions]);

  const value = useMemo<NotificationsContextValue>(
    () => ({
      enabled,
      permissionStatus,
      requestPermissions,
      setEnabled,
      notifyInterruptionIfNeeded,
      sendTestNotification,
    }),
    [
      enabled,
      permissionStatus,
      requestPermissions,
      setEnabled,
      notifyInterruptionIfNeeded,
      sendTestNotification,
    ],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationsProvider');
  }
  return ctx;
}
