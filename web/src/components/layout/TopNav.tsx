import { memo } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  LayoutGrid,
  Moon,
  RefreshCw,
  Shield,
  Sliders,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useTheme } from '../../context/themeContext';
import type { WsConnectionStatus } from '../../types/api';
import { StatusBadge } from '../ui/StatusBadge';

export type DashboardView = 'all' | 'live' | 'analytics';

export interface TopNavProps {
  wsStatus: WsConnectionStatus;
  reconnectAttempt: number;
  activeView: DashboardView;
  isSimulatorMode: boolean;
  onChangeView: (view: DashboardView) => void;
  onOpenSimulator: () => void;
  onReconnect: () => void;
}

const VIEW_ITEMS: Array<{ id: DashboardView; label: string; icon: typeof LayoutGrid }> = [
  { id: 'all', label: 'Genel', icon: LayoutGrid },
  { id: 'live', label: 'Canlı', icon: Activity },
  { id: 'analytics', label: 'Analitik', icon: BarChart3 },
];

export const TopNav = memo(function TopNav({
  wsStatus,
  reconnectAttempt,
  activeView,
  isSimulatorMode,
  onChangeView,
  onOpenSimulator,
  onReconnect,
}: TopNavProps) {
  const { isDark, toggleTheme } = useTheme();

  const wsBadge =
    wsStatus === 'connected'
      ? { variant: 'available' as const, label: 'Canlı Akış Aktif', pulse: true }
      : wsStatus === 'reconnecting'
        ? {
            variant: 'warning' as const,
            label: `Yeniden Bağlanıyor${reconnectAttempt > 0 ? ` (#${reconnectAttempt})` : ''}`,
            pulse: true,
          }
        : wsStatus === 'connecting'
          ? { variant: 'accent' as const, label: 'Bağlanıyor...', pulse: true }
          : { variant: 'focus' as const, label: 'Bağlantı Kesildi', pulse: false };

  return (
    <header className="glass-panel sticky top-0 z-30 border-x-0 border-t-0 print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{
              background: 'linear-gradient(135deg, var(--accent), var(--status-focus))',
              color: '#ffffff',
              boxShadow: '0 6px 18px -4px var(--status-focus-glow)',
            }}
          >
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1
                className="text-base font-bold tracking-tight sm:text-lg"
                style={{ color: 'var(--text-primary)' }}
              >
                OdakGuard IoT
              </h1>
              <span
                className="hidden rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase sm:inline-block"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                v1.0
              </span>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Akıllı Odak, LED &amp; Kesinti Yönetimi
            </p>
          </div>
        </div>

        {/* View Switcher */}
        <nav
          aria-label="Görünüm seçici"
          className="order-3 flex w-full items-center justify-center rounded-xl p-1 sm:order-2 sm:w-auto"
          style={{
            backgroundColor: 'var(--surface-elevated)',
            border: '1px solid var(--border-glass)',
          }}
        >
          {VIEW_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:flex-initial"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="order-2 flex items-center gap-2 sm:order-3">
          <StatusBadge
            variant={wsBadge.variant}
            label={wsBadge.label}
            pulse={wsBadge.pulse}
            icon={
              wsStatus === 'connected' ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )
            }
          />

          {wsStatus !== 'connected' ? (
            <button
              type="button"
              onClick={onReconnect}
              title="WebSocket bağlantısını yenile"
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-glass)',
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Yenile</span>
            </button>
          ) : null}

          {isSimulatorMode ? (
            <button
              type="button"
              onClick={onOpenSimulator}
              title="IoT Simülatör Çekmecesini Aç (Ctrl+Shift+S)"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1px solid var(--border-glass)',
              }}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Simülatör</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Daylight açık temaya geç' : 'Focus Dark koyu temaya geç'}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all hover:opacity-90"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-glass)',
            }}
          >
            <motion.span
              key={isDark ? 'dark' : 'light'}
              initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              className="inline-flex"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" />
              )}
            </motion.span>
            <span className="hidden lg:inline">{isDark ? 'Daylight' : 'Focus Dark'}</span>
          </button>
        </div>
      </div>
    </header>
  );
});
