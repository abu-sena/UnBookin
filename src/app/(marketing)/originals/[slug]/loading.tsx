import { Skeleton } from '@/components/ui/skeleton';

/** E13-01: detail skeleton (light + dark, 375 px first). */
export default function OriginalDetailLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 py-8 sm:px-6">
      <Skeleton className="h-5 w-40" />
      <div className="flex gap-4">
        <Skeleton className="h-32 w-24 shrink-0 rounded-[var(--radius-input)]" />
        <div className="flex w-full flex-col gap-2">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <ul className="flex flex-col gap-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <li key={index}>
            <Skeleton className="h-20 w-full rounded-[var(--radius-card)]" />
          </li>
        ))}
      </ul>
    </div>
  );
}
