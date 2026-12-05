import { getSnapClientConfig } from '@/components/billing/server-config';
import { OriginalLockedModuleNotice } from '@/components/originals/original-locked-module-notice';
import { ModuleReader } from '@/components/reader/module-reader';
import { loadReaderModule } from '@/components/reader/module-page-data';
import { requireUser } from '@/lib/auth/session';
import { getDisplayedPlans } from '@/lib/billing/pricing';
import { LearningError } from '@/lib/learning/errors';
import { getUnbookPath } from '@/lib/learning/queries';
import { loadLockedOriginalModule } from './locked-module-data';

type ModulePageProps = {
  // Next.js 16: `params` is async.
  params: Promise<{ unbookId: string; moduleId: string }>;
  searchParams: Promise<{ layer?: string | string[] }>;
};

const FOCUS_LAYERS = ['eli5', 'practitioner', 'expert'] as const;
type FocusLayer = (typeof FOCUS_LAYERS)[number];

function toFocusLayer(value: string | string[] | undefined): FocusLayer | null {
  return FOCUS_LAYERS.find((layer) => layer === value) ?? null;
}

export default async function ModulePage({ params, searchParams }: ModulePageProps) {
  const { unbookId, moduleId } = await params;
  const focusLayer = toFocusLayer((await searchParams).layer);
  const user = await requireUser(`/unbook/${unbookId}/module/${moduleId}`);
  const identity = { userId: user.id };

  // A locked-but-visible module of an Original shows a buy/upgrade notice
  // instead of a raw 404 (E13-02).
  const locked = await loadLockedOriginalModule(identity, unbookId, moduleId);
  if (locked) {
    const config = getSnapClientConfig();
    const plans = await getDisplayedPlans('A');
    return (
      <OriginalLockedModuleNotice
        originalId={locked.originalId}
        slug={locked.slug}
        title={locked.title}
        moduleTitle={locked.moduleTitle}
        priceIdr={locked.priceIdr}
        clientKey={config.clientKey}
        snapUrl={config.snapUrl}
        plans={plans}
      />
    );
  }

  const moduleData = await loadReaderModule(identity, unbookId, moduleId);

  let nextModuleId: string | null = null;
  try {
    const path = await getUnbookPath(identity, { unbookId });
    const index = path.modules.findIndex((node) => node.moduleId === moduleData.moduleId);
    nextModuleId = index >= 0 ? (path.modules[index + 1]?.moduleId ?? null) : null;
  } catch (error) {
    // The next link is optional; only a real failure should break the module page.
    if (!(error instanceof LearningError)) throw error;
  }

  return <ModuleReader {...moduleData} nextModuleId={nextModuleId} focusLayer={focusLayer} />;
}
