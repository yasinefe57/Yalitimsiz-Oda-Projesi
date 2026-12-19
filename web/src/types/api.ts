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

export interface RecoveryStats {
  avg_recovery_seconds: number;
  median_recovery_seconds: number;
  min_recovery_seconds: number;
  max_recovery_seconds: number;
  recovered_interruptions: number;
  unrecovered_interruptions: number;
}

export interface AnalyticsSummary {
  total_sessions: number;
  completed_sessions: number;
  active_sessions: number;
  total_focus_minutes: number;
  average_focus_score: number;
  best_focus_score: number;
  total_interruptions: number;
  interruptions_by_type: Record<InterruptionType, number> & Record<string, number>;
  current_streak_days: number;
  longest_streak_days: number;
  average_session_minutes: number;
  longest_uninterrupted_minutes: number;
  recovery: RecoveryStats;
}

export interface HeatmapCell {
  day_of_week: number;
  day_name: string;
  hour: number;
  count: number;
  avg_severity: number;
  intensity: number;
}

export interface HeatmapResponse {
  days: string[];
  hours: number[];
  matrix: number[][];
  cells: HeatmapCell[];
  max_count: number;
  total_interruptions: number;
  peak_day: string | null;
  peak_hour: number | null;
}

export type TrendPeriod = 'daily' | 'weekly';

export interface TrendPoint {
  label: string;
  start_date: string;
  end_date: string;
  session_count: number;
  total_focus_minutes: number;
  average_focus_score: number;
  interruption_count: number;
  knock_count: number;
  light_count: number;
  noise_count: number;
}

export interface TrendsResponse {
  period: TrendPeriod;
  days: number;
  points: TrendPoint[];
}

export interface HourPerformance {
  hour: number;
  average_focus_score: number;
  session_count: number;
  average_interruptions: number;
}

export interface HourInterruptionSummary {
  hour: number;
  interruption_count: number;
  average_severity: number;
}

export type RecommendationCategory = 'schedule' | 'environment' | 'recovery' | 'habit';
export type RecommendationPriority = 'high' | 'medium' | 'low';

export interface RecommendationItem {
  category: RecommendationCategory;
  priority: RecommendationPriority;
  title: string;
  description: string;
  metric_hint: string | null;
}

export interface RecommendationsResponse {
  best_focus_hours: HourPerformance[];
  worst_interruption_hours: HourInterruptionSummary[];
  dominant_interruption_source: string | null;
  interruption_breakdown: Record<InterruptionType, number> & Record<string, number>;
  recommendations: RecommendationItem[];
}

export interface ArduinoSensorPacket {
  noise_level: number;
  knock_detected: boolean;
  ldr_value: number;
  led_status: RoomMode;
}

export interface SimulatorStatus {
  mode: 'simulator';
  is_running: boolean;
  is_connected: boolean;
  led_mode: RoomMode;
  interval_sec: number;
  base_ldr: number;
  current_ldr: number;
  base_noise_db: number;
  current_noise_db: number;
  packets_emitted: number;
  last_packet: ArduinoSensorPacket | null;
  last_error: string | null;
}

export interface SimulatorActionResponse {
  action: string;
  packet: ArduinoSensorPacket;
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
