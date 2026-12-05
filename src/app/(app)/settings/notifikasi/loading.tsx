import { Skeleton } from '@/components/ui/skeleton';

/** Notification settings skeleton: heading plus five toggle rows. */
export default function NotificationSettingsLoading() {
  return (
    <div className="flex flex-col gap-6" aria-hidden="true">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="border-border bg-surface divide-border flex flex-col divide-y rounded-[var(--radius-card)] border">
        {[0, 1, 2, 3, 4].map((key) => (
          <div key={key} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-6 w-11 rounded-[var(--radius-full)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
