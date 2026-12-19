export interface SkeletonLoaderProps {
  className?: string;
  lines?: number;
}

export function SkeletonBlock({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-lg ${className}`} aria-hidden="true" />;
}

export function SkeletonLoader({ className = '', lines = 3 }: SkeletonLoaderProps) {
  return (
    <div className={`space-y-3 ${className}`} role="status" aria-label="Yükleniyor">
      {Array.from({ length: lines }).map((_, idx) => (
        <SkeletonBlock
          key={idx}
          className={idx === 0 ? 'h-5 w-2/3' : idx === lines - 1 ? 'h-4 w-4/5' : 'h-4 w-full'}
        />
      ))}
    </div>
  );
}
