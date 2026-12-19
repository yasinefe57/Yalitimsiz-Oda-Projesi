import type {
  AnalyticsSummary,
  ConnectionTestResult,
  FocusSession,
  FocusSessionCreatePayload,
  FocusSessionStopPayload,
  HealthResponse,
  InterruptionLog,
  InterruptionType,
  RecommendationsResponse,
  RoomState,
  RoomStateUpdatePayload,
  SensorReading,
  ServerConfig,
  TrendPeriod,
  TrendsResponse,
} from '../types/api';
import { buildApiBaseUrl } from './serverUrl';

const DEFAULT_TIMEOUT_MS = 8000;

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(0, 'Sunucu yanıt vermedi (zaman aşımı). IP ve portu kontrol edin.');
    }
    const message = err instanceof Error ? err.message : 'Sunucuya ulaşılamıyor';
    throw new ApiError(0, `Ağ hatası: ${message}`);
  } finally {
    clearTimeout(timeoutId);
  }
}

export function createApiClient(config: ServerConfig) {
  const baseUrl = buildApiBaseUrl(config.serverUrl);
  const apiKey = config.apiKey.trim();

  async function request<T>(
    path: string,
    init: RequestInit = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
  ): Promise<T> {
    const url = `${baseUrl}${path}`;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-API-Key': apiKey,
    };

    if (init.body) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetchWithTimeout(
      url,
      {
        ...init,
        headers: {
          ...headers,
          ...(init.headers as Record<string, string> | undefined),
        },
      },
      timeoutMs,
    );

    if (!response.ok) {
      let detail = `İstek başarısız oldu (${response.status})`;
      try {
        const body = (await response.json()) as { detail?: string };
        if (typeof body.detail === 'string' && body.detail.trim().length > 0) {
          detail = body.detail;
        }
      } catch {
        // Non-JSON response
      }

      if (response.status === 401 || response.status === 403) {
        detail = 'API Anahtarı geçersiz veya yetkisiz (401/403).';
      }

      throw new ApiError(response.status, detail);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  return {
    getHealth(): Promise<HealthResponse> {
      return request<HealthResponse>('/health', {}, 5000);
    },

    getRoomState(): Promise<RoomState> {
      return request<RoomState>('/room/state');
    },

    updateRoomState(payload: RoomStateUpdatePayload): Promise<RoomState> {
      return request<RoomState>('/room/state', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    },

    listSessions(params?: {
      limit?: number;
      offset?: number;
      activeOnly?: boolean;
    }): Promise<FocusSession[]> {
      const pairs: string[] = [];
      if (params?.limit !== undefined) pairs.push(`limit=${params.limit}`);
      if (params?.offset !== undefined) pairs.push(`offset=${params.offset}`);
      if (params?.activeOnly !== undefined) pairs.push(`active_only=${String(params.activeOnly)}`);
      const qs = pairs.length > 0 ? `?${pairs.join('&')}` : '';
      return request<FocusSession[]>(`/sessions${qs}`);
    },

    createSession(payload: FocusSessionCreatePayload): Promise<FocusSession> {
      return request<FocusSession>('/sessions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    stopSession(sessionId: number, payload?: FocusSessionStopPayload): Promise<FocusSession> {
      return request<FocusSession>(`/sessions/${sessionId}/stop`, {
        method: 'POST',
        body: payload ? JSON.stringify(payload) : undefined,
      });
    },

    getLatestSensor(): Promise<SensorReading | null> {
      return request<SensorReading | null>('/sensors/latest');
    },

    listInterruptions(params?: {
      sessionId?: number;
      type?: InterruptionType;
      limit?: number;
      offset?: number;
    }): Promise<InterruptionLog[]> {
      const pairs: string[] = [];
      if (params?.sessionId !== undefined) pairs.push(`session_id=${params.sessionId}`);
      if (params?.type !== undefined) pairs.push(`type=${encodeURIComponent(params.type)}`);
      if (params?.limit !== undefined) pairs.push(`limit=${params.limit}`);
      if (params?.offset !== undefined) pairs.push(`offset=${params.offset}`);
      const qs = pairs.length > 0 ? `?${pairs.join('&')}` : '';
      return request<InterruptionLog[]>(`/interruptions${qs}`);
    },

    getAnalyticsSummary(days?: number): Promise<AnalyticsSummary> {
      const qs = days !== undefined ? `?days=${days}` : '';
      return request<AnalyticsSummary>(`/analytics/summary${qs}`);
    },

    getAnalyticsTrends(period: TrendPeriod = 'weekly', days = 28): Promise<TrendsResponse> {
      return request<TrendsResponse>(`/analytics/trends?period=${period}&days=${days}`);
    },

    getAnalyticsRecommendations(days = 30): Promise<RecommendationsResponse> {
      return request<RecommendationsResponse>(`/analytics/recommendations?days=${days}`);
    },

    async testConnection(): Promise<ConnectionTestResult> {
      const started = Date.now();
      try {
        const health = await request<HealthResponse>('/health', {}, 5000);
        const roomState = await request<RoomState>('/room/state', {}, 5000);
        return {
          ok: true,
          latencyMs: Math.max(1, Date.now() - started),
          health,
          roomState,
        };
      } catch (err) {
        const errorMessage =
          err instanceof ApiError
            ? err.detail
            : err instanceof Error
              ? err.message
              : 'Bağlantı doğrulanamadı.';
        return {
          ok: false,
          latencyMs: Math.max(1, Date.now() - started),
          errorMessage,
        };
      }
    },
  };
}

export type OdakApiClient = ReturnType<typeof createApiClient>;
