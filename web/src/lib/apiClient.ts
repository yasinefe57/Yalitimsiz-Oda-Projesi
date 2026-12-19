import type {
  FocusSession,
  FocusSessionCreatePayload,
  FocusSessionStopPayload,
  InterruptionLog,
  InterruptionType,
  RoomState,
  RoomStateUpdatePayload,
  SensorReading,
} from '../types/api';

const DEFAULT_API_BASE_URL = 'http://localhost:8000/api/v1';
const DEFAULT_API_KEY = 'odakguard-local-dev-key-change-me';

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

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  return (configured || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
}

function getApiKey(): string {
  return import.meta.env.VITE_API_KEY?.trim() || DEFAULT_API_KEY;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const headers = new Headers(init.headers);
  headers.set('X-API-Key', getApiKey());
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sunucuya ulaşılamıyor';
    throw new ApiError(0, `Ağ hatası: ${message}`);
  }

  if (!response.ok) {
    let detail = `İstek başarısız oldu (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (typeof body.detail === 'string' && body.detail.trim().length > 0) {
        detail = body.detail;
      }
    } catch {
      // Non-JSON error body
    }
    throw new ApiError(response.status, detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const apiClient = {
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
    const query = new URLSearchParams();
    if (params?.limit !== undefined) query.set('limit', String(params.limit));
    if (params?.offset !== undefined) query.set('offset', String(params.offset));
    if (params?.activeOnly !== undefined) query.set('active_only', String(params.activeOnly));
    const qs = query.toString();
    return request<FocusSession[]>(`/sessions${qs ? `?${qs}` : ''}`);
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
    const query = new URLSearchParams();
    if (params?.sessionId !== undefined) query.set('session_id', String(params.sessionId));
    if (params?.type !== undefined) query.set('type', params.type);
    if (params?.limit !== undefined) query.set('limit', String(params.limit));
    if (params?.offset !== undefined) query.set('offset', String(params.offset));
    const qs = query.toString();
    return request<InterruptionLog[]>(`/interruptions${qs ? `?${qs}` : ''}`);
  },
};
