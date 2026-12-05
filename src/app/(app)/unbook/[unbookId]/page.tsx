import { notFound } from 'next/navigation';
import { SourceDeleteButton } from '@/components/sources/source-delete-button';
import { UnbookPageContent } from '@/components/reader/unbook-page-content';
import { requireUser } from '@/lib/auth/session';
import { LearningError } from '@/lib/learning/errors';
import { getUnbookPath, type UnbookPath } from '@/lib/learning/queries';
import { getMySourceProgress } from '@/lib/sources/queries';
import { OriginalUnbookPage } from './original-unbook-page';

type UnbookPageProps = {
  // Next.js 16: `params` is async.
  params: Promise<{ unbookId: string }>;
};

export default async function UnbookPage({ params }: UnbookPageProps) {
  const { unbookId } = await params;
  const progress = await getMySourceProgress(unbookId);

  // getMySourceProgress rejects invalid ids and rows the user does not own. An
  // Original's Unbook is owned by the admin account, so those readers use the
  // access-aware path instead of the personal progress view.
  if (!progress) return <OriginalUnbookPage unbookId={unbookId} />;

  let path: UnbookPath | null = null;
  if (progress.unbookStatus === 'ready') {
    const user = await requireUser(`/unbook/${unbookId}`);
    try {
      path = await getUnbookPath({ userId: user.id }, { unbookId });
    } catch (error) {
      if (error instanceof LearningError) {
        if (error.code === 'notFound' || error.code === 'invalidInput') notFound();
        // A race during the ready transition keeps the processing view.
      } else {
        throw error;
      }
    }
  }

  return (
    <UnbookPageContent
      progress={progress}
      path={path}
      deleteAction={
        <SourceDeleteButton unbookId={progress.unbookId} title={progress.title} returnToLibrary />
      }
    />
  );
}
