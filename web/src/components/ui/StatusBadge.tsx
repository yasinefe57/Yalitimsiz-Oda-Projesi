import type { ReactNode } from 'react';

export type BadgeVariant = 'focus' | 'available' | 'warning' | 'accent' | 'neutral';

export interface StatusBadgeProps {
  variant?: BadgeVariant;
  label: string;
  pulse?: boolean;
  icon?: ReactNode;
  className?: string;
}

const VARIANT_STYLES: Record<BadgeVariant, { bg: string; color: string; dot: string }> = {
  focus: {
    bg: 'var(--status-focus-soft)',
    color: 'var(--status-focus)',
    dot: 'var(--status-focus)',
  },
  available: {
    bg: 'var(--status-available-soft)',
    color: 'var(--status-available)',
    dot: 'var(--status-available)',
  },
  warning: {
    bg: 'var(--status-warning-soft)',
    color: 'var(--status-warning)',
    dot: 'var(--status-warning)',
  },
  accent: {
    bg: 'var(--accent-soft)',
    color: 'var(--accent)',
    dot: 'var(--accent)',
  },
  neutral: {
    bg: 'var(--surface-elevated)',
    color: 'var(--text-secondary)',
    dot: 'var(--text-muted)',
  },
};

export function StatusBadge({
  variant = 'neutral',
  label,
  pulse = false,
  icon,
  className = '',
}: StatusBadgeProps) {
  const style = VARIANT_STYLES[variant];

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold tracking-wide ${className}`}
      style={{
        backgroundColor: style.bg,
        color: style.color,
        border: '1px solid var(--border-glass)',
      }}
    >
      {icon ? (
        <span className="inline-flex items-center">{icon}</span>
      ) : (
        <span className="relative flex h-2 w-2">
          {pulse && (
            <span
              className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
              style={{ backgroundColor: style.dot }}
            />
          )}
          <span
            className="relative inline-flex h-2 w-2 rounded-full"
            style={{ backgroundColor: style.dot }}
          />
        </span>
      )}
      <span>{label}</span>
    </span>
  );
}
