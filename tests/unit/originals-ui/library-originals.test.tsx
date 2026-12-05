import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OriginalLibrarySection } from '@/components/originals/original-library-section';
import type { OriginalInProgress } from '@/lib/learning/queries';
import messages from '@/messages/id.json';
import { wrap } from './fixtures';

afterEach(cleanup);

const inProgress: OriginalInProgress = {
  originalId: '11111111-1111-4111-8111-111111111111',
  slug: 'fokus-dalam',
  title: 'Fokus Dalam',
  authorName: 'Nadia Putri',
  coverUrl: null,
  modulesRead: 2,
  modulesTotal: 6,
};

describe('OriginalLibrarySection', () => {
  it('empty state links to the Originals catalog', () => {
    render(wrap(<OriginalLibrarySection items={[]} />));

    expect(screen.getByText(messages.originals.library.empty.message)).toBeInTheDocument();
    const links = screen.getAllByRole('link', {
      name: messages.originals.library.empty.action,
    });
    expect(links.some((link) => link.getAttribute('href') === '/originals')).toBe(true);
  });

  it('lists Originals in progress with a link to each detail page', () => {
    render(wrap(<OriginalLibrarySection items={[inProgress]} />));

    expect(screen.getByRole('heading', { name: inProgress.title })).toBeInTheDocument();
    expect(screen.getByText(`oleh ${inProgress.authorName}`)).toBeInTheDocument();
    expect(screen.getByText('2/6 modul')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Fokus Dalam/ })).toHaveAttribute(
      'href',
      `/originals/${inProgress.slug}`,
    );
  });
});
