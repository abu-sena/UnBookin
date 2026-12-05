import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AdminNav } from '@/components/admin/admin-nav';
import { requireAdmin } from '@/lib/auth/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('meta.title'), robots: { index: false, follow: false } };
}

/**
 * E16: the whole panel is admin-only. `requireAdmin` runs before any render and
 * returns notFound() for every non-admin; pages and actions check again.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin('/admin');

  return (
    <div className="bg-background min-h-dvh">
      <div className="flex min-h-dvh flex-col lg:flex-row">
        <AdminNav />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
