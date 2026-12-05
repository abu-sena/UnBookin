import { Skeleton } from '@/components/ui/skeleton';

/** E13-01: catalog skeleton (light + dark, 375 px first). */
export default function OriginalsCatalogLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-11 w-28 rounded-[var(--radius-full)]" />
        ))}
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <li key={index}>
            <Skeleton className="h-[116px] w-full rounded-[var(--radius-card)]" />
          </li>
        ))}
      </ul>
    </div>
  );
}
