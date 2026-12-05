'use client';

import { cn } from '@/lib/utils';

type NotificationSwitchProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Accessible name; the visible label is rendered by the surrounding row. */
  label: string;
  disabled?: boolean;
};

/** Token-styled switch with a full 44px touch target (PRD §12.8). */
export function NotificationSwitch({
  checked,
  onCheckedChange,
  label,
  disabled = false,
}: NotificationSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className="group inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center focus-visible:outline-none"
    >
      <span
        className={cn(
          'duration-fast ease-out-soft relative h-6 w-11 rounded-[var(--radius-full)] border transition-colors',
          checked ? 'bg-primary border-primary' : 'bg-surface-2 border-border',
          'group-focus-visible:ring-ring/50 group-focus-visible:ring-[3px]',
          disabled && 'opacity-50',
        )}
      >
        <span
          className={cn(
            'bg-background absolute top-0.5 left-0.5 size-5 rounded-[var(--radius-full)] shadow transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </button>
  );
}
