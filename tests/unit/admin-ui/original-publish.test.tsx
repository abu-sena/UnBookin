import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import messages from '@/messages/id.json';

vi.mock('@/lib/admin/actions', () => ({ publishOriginal: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { OriginalPublish } from '@/components/admin/original-publish';
import { renderWithIntl } from './helpers';

const t = messages.admin.originals.detail;

afterEach(cleanup);

describe('OriginalPublish', () => {
  it('is disabled until the Unbook is ready and not taken down', () => {
    renderWithIntl(
      <OriginalPublish originalId="o1" published={false} unbookStatus="generating" takenDown={false} />,
    );
    expect(screen.getByRole('button', { name: t.publish })).toBeDisabled();
  });

  it('stays disabled when the Unbook is taken down even if ready', () => {
    renderWithIntl(
      <OriginalPublish originalId="o1" published={false} unbookStatus="ready" takenDown />,
    );
    expect(screen.getByRole('button', { name: t.publish })).toBeDisabled();
  });

  it('enables publishing for a ready, live Unbook', () => {
    renderWithIntl(
      <OriginalPublish originalId="o1" published={false} unbookStatus="ready" takenDown={false} />,
    );
    expect(screen.getByRole('button', { name: t.publish })).toBeEnabled();
  });
});
