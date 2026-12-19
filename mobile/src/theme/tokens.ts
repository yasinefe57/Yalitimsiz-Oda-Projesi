export type ThemeMode = 'dark' | 'light';

export interface ThemePalette {
  mode: ThemeMode;
  label: string;
  bgCanvas: string;
  surfaceGlass: string;
  surfaceGlassHover: string;
  surfaceElevated: string;
  borderGlass: string;
  borderGlassStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  statusFocus: string;
  statusFocusSoft: string;
  statusFocusGlow: string;
  statusAvailable: string;
  statusAvailableSoft: string;
  statusAvailableGlow: string;
  statusWarning: string;
  statusWarningSoft: string;
  accent: string;
  accentSoft: string;
  skeletonBase: string;
  skeletonShimmer: string;
  inputBg: string;
  dangerText: string;
}

export const FOCUS_DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  label: 'Focus Dark',
  bgCanvas: '#090D16',
  surfaceGlass: 'rgba(17, 24, 39, 0.78)',
  surfaceGlassHover: 'rgba(23, 33, 54, 0.88)',
  surfaceElevated: 'rgba(30, 41, 59, 0.72)',
  borderGlass: 'rgba(148, 163, 184, 0.16)',
  borderGlassStrong: 'rgba(148, 163, 184, 0.28)',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  statusFocus: '#F43F5E',
  statusFocusSoft: 'rgba(244, 63, 94, 0.16)',
  statusFocusGlow: 'rgba(244, 63, 94, 0.35)',
  statusAvailable: '#10B981',
  statusAvailableSoft: 'rgba(16, 185, 129, 0.16)',
  statusAvailableGlow: 'rgba(16, 185, 129, 0.35)',
  statusWarning: '#F59E0B',
  statusWarningSoft: 'rgba(245, 158, 11, 0.16)',
  accent: '#6366F1',
  accentSoft: 'rgba(99, 102, 241, 0.18)',
  skeletonBase: 'rgba(148, 163, 184, 0.14)',
  skeletonShimmer: 'rgba(148, 163, 184, 0.26)',
  inputBg: 'rgba(15, 23, 42, 0.85)',
  dangerText: '#FDA4AF',
};

export const DAYLIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  label: 'Daylight',
  bgCanvas: '#F4F7FB',
  surfaceGlass: 'rgba(255, 255, 255, 0.84)',
  surfaceGlassHover: 'rgba(255, 255, 255, 0.96)',
  surfaceElevated: 'rgba(241, 245, 249, 0.92)',
  borderGlass: 'rgba(15, 23, 42, 0.10)',
  borderGlassStrong: 'rgba(15, 23, 42, 0.18)',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  statusFocus: '#E11D48',
  statusFocusSoft: 'rgba(225, 29, 72, 0.12)',
  statusFocusGlow: 'rgba(225, 29, 72, 0.25)',
  statusAvailable: '#059669',
  statusAvailableSoft: 'rgba(5, 150, 105, 0.12)',
  statusAvailableGlow: 'rgba(5, 150, 105, 0.25)',
  statusWarning: '#D97706',
  statusWarningSoft: 'rgba(217, 119, 6, 0.14)',
  accent: '#4F46E5',
  accentSoft: 'rgba(79, 70, 229, 0.12)',
  skeletonBase: 'rgba(15, 23, 42, 0.08)',
  skeletonShimmer: 'rgba(15, 23, 42, 0.16)',
  inputBg: 'rgba(255, 255, 255, 0.95)',
  dangerText: '#BE123C',
};

export const THEME_PALETTES: Record<ThemeMode, ThemePalette> = {
  dark: FOCUS_DARK_PALETTE,
  light: DAYLIGHT_PALETTE,
};

export const TYPOGRAPHY = {
  hero: { fontSize: 32, lineHeight: 38, fontWeight: '800' as const, letterSpacing: -0.6 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const, letterSpacing: -0.3 },
  subtitle: { fontSize: 15, lineHeight: 21, fontWeight: '600' as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
  mono: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  full: 9999,
} as const;
