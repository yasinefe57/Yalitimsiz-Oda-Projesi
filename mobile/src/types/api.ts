export type RoomMode = 'FOCUS' | 'AVAILABLE';
export type LedColor = 'RED' | 'GREEN' | 'AMBER';
export type InterruptionType = 'knock' | 'light' | 'noise';

export interface RoomState {
  id: number;
  status: RoomMode;
  led_color: LedColor;
  active_session_id: number | null;
  updated_at: string;
}

export interface RoomStateUpdatePayload {
  status: RoomMode;
  led_color?: LedColor | null;
  active_session_id?: number | null;
}

export interface FocusSession {
  id: number;
  started_at: string;
  ended_at: string | null;
  target_duration_minutes: number;
  mode: string;
  focus_score: number | null;
  interruption_count: number;
  is_active: boolean;
  notes: string | null;
}

export interface FocusSessionCreatePayload {
  target_duration_minutes: number;
  mode?: string;
  notes?: string | null;
}

export interface FocusSessionStopPayload {
  focus_score?: number | null;
  notes?: string | null;
}

export interface SensorReading {
  id: number;
  noise_level: number;
  knock_detected: boolean;
  ldr_value: number;
  led_status: RoomMode;
  timestamp: string;
}

export interface InterruptionLog {
  id: number;
  session_id: number | null;
  type: InterruptionType;
  severity: number;
  timestamp: string;
  source: string;
  details: string | null;
}

export interface HealthResponse {
  status: string;
  app_name?: string;
  version?: string;
  environment?: string;
  hardware_mode?: string;
  active_ws_connections?: number;
  timestamp?: string;
}

export type WsConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type WsServerEvent =
  | { type: 'connected'; data: { message: string }; timestamp: string }
  | { type: 'heartbeat'; timestamp: string }
  | { type: 'pong'; timestamp: string }
  | { type: 'sensor_reading'; data: SensorReading; timestamp: string }
  | { type: 'interruption_detected'; data: InterruptionLog; timestamp: string }
  | { type: 'room_state_updated'; data: RoomState; timestamp: string }
  | { type: 'session_started'; data: FocusSession; timestamp: string }
  | { type: 'session_stopped'; data: FocusSession; timestamp: string };

export interface ServerConfig {
  serverUrl: string;
  apiKey: string;
  wsToken: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number;
  health?: HealthResponse;
  roomState?: RoomState;
  errorMessage?: string;
}
