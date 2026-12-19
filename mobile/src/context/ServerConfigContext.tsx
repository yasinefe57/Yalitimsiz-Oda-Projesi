import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createApiClient, type OdakApiClient } from '../lib/apiClient';
import { normalizeServerUrl } from '../lib/serverUrl';
import type { ServerConfig } from '../types/api';

const STORAGE_KEY = 'odakguard:server_config_v1';

const DEFAULT_CONFIG: ServerConfig = {
  serverUrl: normalizeServerUrl(
    process.env.EXPO_PUBLIC_DEFAULT_SERVER_URL ?? 'http://192.168.1.100:8000',
  ),
  apiKey: process.env.EXPO_PUBLIC_DEFAULT_API_KEY ?? 'odakguard-local-dev-key-change-me',
  wsToken: process.env.EXPO_PUBLIC_DEFAULT_WS_TOKEN ?? 'odakguard-ws-dev-token-change-me',
};

export interface ServerConfigContextValue {
  config: ServerConfig;
  isHydrated: boolean;
  apiClient: OdakApiClient;
  saveConfig: (next: ServerConfig) => Promise<void>;
  resetConfig: () => Promise<void>;
}

const ServerConfigContext = createContext<ServerConfigContextValue | null>(null);

export function ServerConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<ServerConfig>(DEFAULT_CONFIG);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as Partial<ServerConfig>;
        if (typeof parsed.serverUrl === 'string' && parsed.serverUrl.trim().length > 0) {
          setConfig({
            serverUrl: normalizeServerUrl(parsed.serverUrl),
            apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : DEFAULT_CONFIG.apiKey,
            wsToken: typeof parsed.wsToken === 'string' ? parsed.wsToken : DEFAULT_CONFIG.wsToken,
          });
        }
      })
      .catch(() => {
        // Keep defaults on corrupted storage
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const saveConfig = useCallback(async (next: ServerConfig) => {
    const normalized: ServerConfig = {
      serverUrl: normalizeServerUrl(next.serverUrl),
      apiKey: next.apiKey.trim(),
      wsToken: next.wsToken.trim(),
    };
    setConfig(normalized);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  }, []);

  const resetConfig = useCallback(async () => {
    setConfig(DEFAULT_CONFIG);
    await AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  const apiClient = useMemo(() => createApiClient(config), [config]);

  const value = useMemo<ServerConfigContextValue>(
    () => ({
      config,
      isHydrated,
      apiClient,
      saveConfig,
      resetConfig,
    }),
    [config, isHydrated, apiClient, saveConfig, resetConfig],
  );

  return <ServerConfigContext.Provider value={value}>{children}</ServerConfigContext.Provider>;
}

export function useServerConfig(): ServerConfigContextValue {
  const ctx = useContext(ServerConfigContext);
  if (!ctx) {
    throw new Error('useServerConfig must be used within a ServerConfigProvider');
  }
  return ctx;
}
