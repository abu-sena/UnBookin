'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { ErrorState } from '@/components/ui-kit/error-state';

export default function NotifikasiError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const t = useTranslations('notifications.ui');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorState message={t('loadError')} retryLabel={t('retry')} onRetry={retry} />;
}
