import { Card } from '../ui/Card';
import { Skeleton } from '../ui/Skeleton';

/** Roughly as tall as the loaded page, so the content does not jump when it arrives. */
export function AuroraSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" role="status" aria-label="Ładowanie prognozy zorzy">
      <div className="space-y-4 lg:col-span-7">
        <Card variant="hero" className="h-[330px] space-y-4 p-5 sm:p-6 lg:h-[288px]">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-28 w-full rounded-[16px]" />
        </Card>
        <Card variant="card" className="h-[400px] space-y-4 p-5 sm:p-6">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-44 w-full rounded-[16px]" />
        </Card>
      </div>
      <div className="space-y-2.5 lg:col-span-5">
        {[0, 1, 2].map((i) => (
          <Card key={i} variant="list" className="h-[128px] space-y-3 p-4 sm:p-5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-full" />
          </Card>
        ))}
      </div>
    </div>
  );
}
