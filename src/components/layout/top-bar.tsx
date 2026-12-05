import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { FlameIcon, SettingsIcon, UserIcon, UserRoundIcon } from 'lucide-react';
import { NotificationBell } from '@/components/notifications/notification-bell';
import type { NotificationItemView } from '@/components/notifications/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { signOutAction } from '@/lib/auth/actions';
import { getCurrentUser } from '@/lib/auth/session';
import { listNotifications, getUnreadCount } from '@/lib/notify/queries';
import { BrandLogo } from '@/components/brand-logo';
import { StreakFlame } from '@/components/game/streak-flame';

type BellData = { unreadCount: number; items: NotificationItemView[] };

const EMPTY_BELL: BellData = { unreadCount: 0, items: [] };

/** Server-rendered bell data; a failed or signed-out read never breaks the app shell. */
async function loadBell(): Promise<BellData> {
  const user = await getCurrentUser();
  if (!user) return EMPTY_BELL;
  try {
    const [unreadCount, page] = await Promise.all([getUnreadCount(), listNotifications({})]);
    return { unreadCount, items: page.items.slice(0, 10) };
  } catch {
    return EMPTY_BELL;
  }
}

type TopBarProps = {
  user?: { name?: string | null; image?: string | null; role?: 'user' | 'admin' | null };
  /** Optional page title; defaults to the app name. */
  title?: string;
  /** Streak day count; omitted renders the flame placeholder only. */
  streakCount?: number;
  /** Whether XP was earned today; false renders the flame muted. */
  activeToday?: boolean;
};

export async function TopBar({ title, streakCount, activeToday = false, user }: TopBarProps) {
  const [tTopBar, tAuth, tProfile, tSettings, tAdmin, bell] = await Promise.all([
    getTranslations('topBar'),
    getTranslations('auth'),
    getTranslations('profile'),
    getTranslations('settings'),
    getTranslations('admin'),
    loadBell(),
  ]);

  return (
    <header className="border-border bg-background/90 sticky top-0 z-40 border-b backdrop-blur">
      <div className="flex h-14 items-center justify-between gap-2 px-4 lg:px-6">
        {title ? (
          <h1 className="text-h3 truncate">{title}</h1>
        ) : (
          <Link href="/home" className="inline-flex min-h-11 min-w-0 items-center">
            <BrandLogo className="w-28 sm:w-36" sizes="(min-width: 640px) 144px, 112px" />
          </Link>
        )}

        <div className="flex items-center gap-1">
          {streakCount === undefined ? (
            <span
              className="text-small text-text-muted inline-flex min-h-11 items-center gap-1 px-2 font-semibold"
              aria-label={tTopBar('streakAria')}
            >
              <FlameIcon className="size-5 opacity-60" aria-hidden="true" />
            </span>
          ) : (
            <StreakFlame count={streakCount} activeToday={activeToday} />
          )}

          <NotificationBell unreadCount={bell.unreadCount} items={bell.items} />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={tTopBar('profile')}>
                <Avatar className="size-8">
                  {user?.image && (
                    <AvatarImage src={user.image} alt={user.name ?? tTopBar('profile')} />
                  )}
                  <AvatarFallback className="bg-primary-soft text-primary">
                    {user?.name?.trim().slice(0, 2).toUpperCase() || (
                      <UserIcon className="size-4" aria-hidden="true" />
                    )}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {user?.name && (
                <DropdownMenuLabel className="max-w-56 truncate">{user.name}</DropdownMenuLabel>
              )}
              {user?.role === 'admin' && (
                <DropdownMenuItem asChild>
                  <Link href="/admin" className="min-h-11 w-full">
                    {tAdmin('nav.adminLink')}
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <Link href="/profile" className="min-h-11 w-full">
                  <UserRoundIcon />
                  {tProfile('title')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/settings" className="min-h-11 w-full">
                  <SettingsIcon />
                  {tSettings('title')}
                </Link>
              </DropdownMenuItem>
              <form action={signOutAction}>
                <DropdownMenuItem asChild>
                  <button type="submit" className="min-h-11 w-full">
                    {tAuth('signOut')}
                  </button>
                </DropdownMenuItem>
              </form>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
