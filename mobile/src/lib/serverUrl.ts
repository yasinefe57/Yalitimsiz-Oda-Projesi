/**
 * Normalizes a user-supplied server address (e.g. "192.168.1.42:8000" or "http://192.168.1.42:8000/")
 * into a clean origin string without trailing slashes or `/api/v1`.
 */
export function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return withScheme.replace(/\/+$/, '').replace(/\/api\/v1$/i, '');
}

export function isValidServerUrl(raw: string): boolean {
  const normalized = normalizeServerUrl(raw);
  if (!normalized) return false;
  return /^https?:\/\/[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(normalized);
}

export function buildApiBaseUrl(serverUrl: string): string {
  const normalized = normalizeServerUrl(serverUrl);
  return `${normalized}/api/v1`;
}

export function buildWebSocketUrl(serverUrl: string, wsToken: string): string {
  const normalized = normalizeServerUrl(serverUrl);
  const wsBase = normalized.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
  const encodedToken = encodeURIComponent(wsToken.trim());
  return `${wsBase}/ws/live?token=${encodedToken}`;
}
