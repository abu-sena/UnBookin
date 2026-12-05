import { notFound } from 'next/navigation';
import { getSnapClientConfig } from '@/components/billing/server-config';
import { OriginalLockedActions } from '@/components/originals/original-locked-actions';
import { UnbookPathView } from '@/components/reader/unbook-path-view';
import { requireUser } from '@/lib/auth/session';
import { getDisplayedPlans } from '@/lib/billing/pricing';
import { LearningError } from '@/lib/learning/errors';
import { getUnbookPath, type UnbookPath } from '@/lib/learning/queries';
import { getOriginalAccess } from '@/lib/originals/access';
import { loadOriginalForUnbook } from './original-page-data';

/**
 * E13-02: an Original's Unbook path, shown to a reader who does not own the
 * Unbook row. Locked modules stay visible with a buy/upgrade action.
 */
export async function OriginalUnbookPage({ unbookId }: { unbookId: string }) {
  const user = await requireUser(`/unbook/${unbookId}`);
  const identity = { userId: user.id };

  let path: UnbookPath;
  try {
    path = await getUnbookPath(identity, { unbookId });
  } catch (error) {
    if (error instanceof LearningError) notFound();
    throw error;
  }

  const header = await loadOriginalForUnbook(unbookId);
  if (!header) notFound();

  const access = await getOriginalAccess(
    { userId: user.id, role: user.role },
    header.originalId,
  );
  if (access.reason === 'none') notFound();

  const config = getSnapClientConfig();
  const plans = access.full ? [] : await getDisplayedPlans('A');

  const lockedAction =
    access.full ? undefined : (
      <OriginalLockedActions
        originalId={header.originalId}
        priceIdr={header.priceIdr}
        clientKey={config.clientKey}
        snapUrl={config.snapUrl}
        returnPath={`/unbook/${unbookId}`}
        plans={plans}
      />
    );

  return (
    <UnbookPathView
      path={path}
      original={{ authorName: header.authorName, full: access.full, lockedAction }}
    />
  );
}
