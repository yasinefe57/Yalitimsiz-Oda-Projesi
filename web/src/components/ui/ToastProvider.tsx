import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import {
  ToastContext,
  type ToastContextValue,
  type ToastInput,
  type ToastTone,
} from './toastContext';

interface ToastItem extends ToastInput {
  id: string;
  tone: ToastTone;
}

const TONE_CONFIG: Record<ToastTone, { color: string; bg: string; icon: typeof Info }> = {
  info: {
    color: 'var(--accent)',
    bg: 'var(--accent-soft)',
    icon: Info,
  },
  success: {
    color: 'var(--status-available)',
    bg: 'var(--status-available-soft)',
    icon: CheckCircle2,
  },
  warning: {
    color: 'var(--status-warning)',
    bg: 'var(--status-warning-soft)',
    icon: AlertTriangle,
  },
  error: {
    color: 'var(--status-focus)',
    bg: 'var(--status-focus-soft)',
    icon: XCircle,
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, description, tone = 'info', durationMs = 4500 }: ToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const next: ToastItem = { id, title, description, tone, durationMs };

      setToasts((prev) => [next, ...prev].slice(0, 4));

      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  const value = useMemo<ToastContextValue>(
    () => ({ pushToast, dismissToast }),
    [pushToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:top-5 sm:right-5 sm:bottom-auto"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const config = TONE_CONFIG[toast.tone];
            const Icon = config.icon;
            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 36, scale: 0.96 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="glass-panel pointer-events-auto flex items-start gap-3 rounded-xl p-3.5"
                style={{
                  borderLeft: `3px solid ${config.color}`,
                }}
              >
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: config.bg, color: config.color }}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {toast.title}
                  </p>
                  {toast.description ? (
                    <p
                      className="mt-0.5 text-xs leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {toast.description}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Bildirimi kapat"
                  className="rounded-lg p-1 transition-colors hover:opacity-80"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
