export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[14px] bg-[var(--g-surface-container-high)] ${className}`}
    />
  );
}
