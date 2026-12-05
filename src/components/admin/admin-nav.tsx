'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from 'cn';

const LINKS = [
  { href: '/admin', key: 'dashboard' },
  { href: '/admin/pengguna', key: 'users' },
  { href: '/admin/originals', key: 'originals' },
  { href: '/admin/katalog', key: 'catalog' },
  { href: '/admin/model-ai', key: 'aiModels' },
  { href: '/admin/laporan', key: 'takedowns' },
  { href: '/admin/unbook-gagal', key: 'failedUnbooks' },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Admin navigation: top tabs on phones (scrolls on its own) and a side rail on desktop. */
export function AdminNav() {
  const t = useTranslations('admin');
  const pathname = usePathname() ?? '/admin';

  return (
    <>
      <nav
        aria-label={t('nav.ariaLabel')}
        className="border-border bg-background/95 sticky top-0 z-30 w-full max-w-full overflow-x-auto border-b lg:hidden"
      >
        <ul className="flex w-max gap-1 px-3 py-1">
          {LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'text-small inline-flex min-h-11 items-center rounded-[var(--radius-button)] px-3 font-medium whitespace-nowrap',
                    active
                      ? 'bg-primary-soft text-primary'
                      : 'text-text-muted hover:text-text',
                  )}
                >
                  {t(`nav.${link.key}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav
        aria-label={t('nav.ariaLabel')}
        className="border-border hidden w-56 shrink-0 border-r lg:block"
      >
        <ul className="sticky top-0 flex flex-col gap-1 p-3">
          {LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'text-small inline-flex min-h-11 w-full items-center rounded-[var(--radius-button)] px-3 font-medium',
                    active
                      ? 'bg-primary-soft text-primary'
                      : 'text-text-muted hover:bg-surface-2 hover:text-text',
                  )}
                >
                  {t(`nav.${link.key}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
