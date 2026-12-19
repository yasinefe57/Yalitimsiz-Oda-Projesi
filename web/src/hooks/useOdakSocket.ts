import { useCallback, useEffect, useRef, useState } from 'react';
import type { WsConnectionStatus, WsServerEvent } from '../types/api';

const DEFAULT_WS_URL = 'ws://localhost:8000/ws/live';
const DEFAULT_WS_TOKEN = 'odakguard-ws-dev-token-change-me';

const INITIAL_RETRY_MS = 1000;
const MAX_RETRY_MS = 15000;
const PING_INTERVAL_MS = 25000;

export interface UseOdakSocketOptions {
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

function buildSocketUrl(): string {
  const base = (import.meta.env.VITE_WS_URL?.trim() || DEFAULT_WS_URL).replace(/\/+$/, '');
  const token = import.meta.env.VITE_WS_TOKEN?.trim() || DEFAULT_WS_TOKEN;
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}token=${encodeURIComponent(token)}`;
}

export function useOdakSocket(options: UseOdakSocketOptions = {}): UseOdakSocketResult {
  const { enabled = true, onEvent, onStatusChange } = options;

  const [socketStatus, setSocketStatus] = useState<WsConnectionStatus>('connecting');
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [lastMessageAt, setLastMessageAt] = useState<string | null>(null);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const onEventRef = useRef(onEvent);
  const onStatusChangeRef = useRef(onStatusChange);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;
    let attempt = 0;
    let ws: WebSocket | null = null;
    let retryTimer: number | null = null;
    let pingTimer: number | null = null;

    const clearTimers = () => {
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const notifyStatus = (next: WsConnectionStatus) => {
      setSocketStatus(next);
      onStatusChangeRef.current?.(next);
    };

    const scheduleReconnect = () => {
      attempt += 1;
      setReconnectAttempt(attempt);
      notifyStatus('reconnecting');
      const exponentialDelay = Math.min(MAX_RETRY_MS, INITIAL_RETRY_MS * 2 ** (attempt - 1));
      const jitter = Math.round(Math.random() * 400);
      retryTimer = window.setTimeout(openSocket, exponentialDelay + jitter);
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

      let socket: WebSocket;
      try {
        socket = new WebSocket(buildSocketUrl());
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

        pingTimer = window.setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send('ping');
          }
        }, PING_INTERVAL_MS);
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        if (cancelled) return;
        try {
          const parsed = JSON.parse(event.data) as WsServerEvent;
          if (parsed && typeof parsed.type === 'string') {
            setLastMessageAt(parsed.timestamp ?? new Date().toISOString());
            onEventRef.current?.(parsed);
          }
        } catch {
          // Ignore malformed frames
        }
      };

      socket.onerror = () => {
        // Browser triggers onclose right after onerror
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
  }, [enabled, reconnectNonce]);

  const reconnectNow = useCallback(() => {
    setReconnectAttempt(0);
    setSocketStatus('connecting');
    setReconnectNonce((n) => n + 1);
  }, []);

  return {
    status: enabled ? socketStatus : 'disconnected',
    reconnectAttempt,
    lastMessageAt,
    reconnectNow,
  };
}
