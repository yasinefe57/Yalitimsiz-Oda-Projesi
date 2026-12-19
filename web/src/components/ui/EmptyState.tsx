import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center ${className}`}
      style={{
        borderColor: 'var(--border-glass-strong)',
        backgroundColor: 'var(--surface-elevated)',
      }}
    >
      <div
        className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{
          backgroundColor: 'var(--accent-soft)',
          color: 'var(--accent)',
        }}
      >
        {icon}
      </div>
      <h4 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h4>
      <p className="mt-1 max-w-xs text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
