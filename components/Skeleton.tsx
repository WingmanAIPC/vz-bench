export function Skeleton({
  className = "",
}: {
  className?: string;
}) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

/** Minimal shell used while Suspense resolves login / quote. */
export function PageSkeleton({
  rows = 3,
}: {
  rows?: number;
}) {
  return (
    <div className="grid gap-3" role="status" aria-label="Loading">
      <Skeleton className="h-8 w-2/5" />
      <Skeleton className="h-4 w-3/5" />
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-20 w-full rounded-2xl" />
      ))}
    </div>
  );
}
