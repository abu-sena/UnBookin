import {
  AwardIcon,
  BarChart3Icon,
  BellIcon,
  BookOpenIcon,
  CalendarClockIcon,
  CreditCardIcon,
  FlameIcon,
  TrendingUpIcon,
} from 'lucide-react';

type NotificationKindIconProps = {
  kind: string;
  className?: string;
};

/** Line icon per notification kind; a literal component per branch keeps the compiler happy. */
export function NotificationKindIcon({ kind, className }: NotificationKindIconProps) {
  switch (kind) {
    case 'unbook_ready':
      return <BookOpenIcon className={className} aria-hidden="true" />;
    case 'review_due':
      return <CalendarClockIcon className={className} aria-hidden="true" />;
    case 'streak_risk':
      return <FlameIcon className={className} aria-hidden="true" />;
    case 'weekly_summary':
      return <BarChart3Icon className={className} aria-hidden="true" />;
    case 'renewal_reminder':
      return <CreditCardIcon className={className} aria-hidden="true" />;
    case 'badge_earned':
      return <AwardIcon className={className} aria-hidden="true" />;
    case 'level_up':
      return <TrendingUpIcon className={className} aria-hidden="true" />;
    default:
      return <BellIcon className={className} aria-hidden="true" />;
  }
}
