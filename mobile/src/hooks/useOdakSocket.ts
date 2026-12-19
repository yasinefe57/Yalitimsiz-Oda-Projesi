import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { buildWebSocketUrl, isValidServerUrl } from '../lib/serverUrl';
import type { ServerConfig, WsConnectionStatus, WsServerEvent } from '../types/api';

const INITIAL_RETRY_MS = 1000;
const MAX_RETRY_MS = 15000;
const PING_INTERVAL_MS = 25000;

export interface UseOdakSocketOptions {
  config: ServerConfig;
  enabled?: boolean;
  onEvent?: (event: WsServerEvent) => void;
  onStatusChange?: (status: WsConnectionStatus) => void;
}

export interface UseOdakSocketResult {
  status: WsConnectionStatus;
  reconnectAttempt: number;
  lastMessageAt: string | null;
  reconnectNow: () => void;
}

export function useOdakSocket({
  config,
  enabled = true,
  onEvent,
  onStatusChange,
}: UseOdakSocketOptions): UseOdakSocketResult {
  const [socketStatus, setSocketStatus] = useState<WsConnectionStatus>('connecting');
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [lastMessageAt, setLastMessageAt] = useState<string | null>(null);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const [isAppActive, setIsAppActive] = useState<boolean>(AppState.currentState === 'active');

  const onEventRef = useRef(onEvent);
  const onStatusChangeRef = useRef(onStatusChange);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setIsAppActive(nextState === 'active');
    });
    return () => {
      subscription.remove();
    };
  }, []);

  const canConnect = enabled && isAppActive && isValidServerUrl(config.serverUrl);

  useEffect(() => {
    if (!canConnect) {
      return;
    }

    let cancelled = false;
    let attempt = 0;
    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    const clearTimers = () => {
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (pingTimer !== null) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const notifyStatus = (next: WsConnectionStatus) => {
      setSocketStatus(next);
      onStatusChangeRef.current?.(next);
    };

    const scheduleReconnect = () => {
      if (cancelled) return;
      attempt += 1;
      setReconnectAttempt(attempt);
      notifyStatus('reconnecting');
      const exponentialDelay = Math.min(MAX_RETRY_MS, INITIAL_RETRY_MS * 2 ** (attempt - 1));
      const jitter = Math.round(Math.random() * 450);
      retryTimer = setTimeout(openSocket, exponentialDelay + jitter);
    };

    function openSocket() {
      if (cancelled) return;
      clearTimers();

      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
        ws = null;
      }

      if (attempt === 0) {
        notifyStatus('connecting');
      }

      let socket: WebSocket;
      try {
        const wsUrl = buildWebSocketUrl(config.serverUrl, config.wsToken);
        socket = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      ws = socket;

      socket.onopen = () => {
        if (cancelled) {
          socket.close();
          return;
        }
        attempt = 0;
        setReconnectAttempt(0);
        notifyStatus('connected');

        pingTimer = setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            try {
              ws.send('ping');
            } catch {
              // Socket closed between check and send
            }
          }
        }, PING_INTERVAL_MS);
      };

      socket.onmessage = (event) => {
        if (cancelled) return;
        try {
          const raw = typeof event.data === 'string' ? event.data : '';
          if (!raw) return;
          const parsed = JSON.parse(raw) as WsServerEvent;
          if (parsed && typeof parsed.type === 'string') {
            setLastMessageAt(parsed.timestamp ?? new Date().toISOString());
            onEventRef.current?.(parsed);
          }
        } catch {
          // Ignore malformed JSON frames
        }
      };

      socket.onerror = () => {
        // React Native invokes onclose after onerror; reconnect handled there
      };

      socket.onclose = () => {
        clearTimers();
        ws = null;
        if (cancelled) return;
        scheduleReconnect();
      };
    }

    openSocket();

    return () => {
      cancelled = true;
      clearTimers();
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close();
        ws = null;
      }
    };
  }, [canConnect, config.serverUrl, config.wsToken, reconnectNonce]);

  const reconnectNow = useCallback(() => {
    setReconnectAttempt(0);
    setSocketStatus('connecting');
    setReconnectNonce((prev) => prev + 1);
  }, []);

  return {
    status: canConnect ? socketStatus : 'disconnected',
    reconnectAttempt,
    lastMessageAt,
    reconnectNow,
  };
}
