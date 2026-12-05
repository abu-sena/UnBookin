import Link from 'next/link';
import { cn } from '@/lib/utils';

export type InterestChip = { slug: string; name: string };

type InterestChipsProps = {
  interests: InterestChip[];
  active: string;
  allLabel: string;
  label: string;
};

/**
 * E13-01: interest filter as plain links, so the URL stays shareable and the
 * catalog keeps working without client state.
 */
export function InterestChips({ interests, active, allLabel, label }: InterestChipsProps) {
  const chipClass =
    'text-small inline-flex min-h-11 items-center rounded-[var(--radius-full)] border px-3 transition-colors duration-fast ease-out-soft focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none';

  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      <Link
        href="/originals"
        aria-current={active === '' ? 'page' : undefined}
        className={cn(
          chipClass,
          active === ''
            ? 'border-primary bg-primary-soft text-text'
            : 'border-border bg-surface text-text-muted hover:border-primary/40',
        )}
      >
        {allLabel}
      </Link>
      {interests.map((interest) => {
        const selected = active === interest.slug;
        return (
          <Link
            key={interest.slug}
            href={`/originals?interest=${encodeURIComponent(interest.slug)}`}
            aria-current={selected ? 'page' : undefined}
            className={cn(
              chipClass,
              selected
                ? 'border-primary bg-primary-soft text-text'
                : 'border-border bg-surface text-text-muted hover:border-primary/40',
            )}
          >
            {interest.name}
          </Link>
        );
      })}
    </nav>
  );
}
