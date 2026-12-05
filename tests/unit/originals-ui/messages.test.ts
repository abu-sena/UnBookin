import { describe, expect, it } from 'vitest';
import messages from '@/messages/id.json';

const ORIGINAL_KEYS = [
  'catalog.title',
  'catalog.description',
  'catalog.metaTitle',
  'catalog.metaDescription',
  'catalog.filterLabel',
  'catalog.allInterests',
  'catalog.author',
  'catalog.moduleCount',
  'catalog.minutes',
  'catalog.includedInPro',
  'catalog.empty.message',
  'catalog.empty.action',
  'catalog.noMatches.message',
  'catalog.noMatches.action',
  'detail.metaTitle',
  'detail.metaDescription',
  'detail.back',
  'detail.modulesTitle',
  'detail.sampleBadge',
  'detail.lockedBadge',
  'detail.lockedHint',
  'detail.minutes',
  'detail.modulesEmpty',
  'detail.actions.signIn',
  'detail.actions.trySample',
  'detail.actions.buy',
  'detail.actions.upgrade',
  'detail.actions.start',
  'detail.actions.continue',
  'detail.actions.processing',
  'detail.actions.missingClientKey',
  'detail.actions.error',
  'library.title',
  'library.description',
  'library.explore',
  'library.author',
  'library.progress',
  'library.empty.message',
  'library.empty.action',
  'path.author',
  'path.lockedTitle',
  'path.lockedBody',
  'lockedModule.title',
  'lockedModule.body',
  'lockedModule.back',
  'devUi.title',
  'devUi.description',
  'devUi.catalogTitle',
  'devUi.detailTitle',
  'devUi.signedOut',
  'devUi.sample',
  'devUi.plan',
  'devUi.purchase',
  'devUi.lockedTitle',
];

function read(namespace: object, path: string): unknown {
  return path.split('.').reduce<unknown>((node, part) => {
    if (node && typeof node === 'object') return (node as Record<string, unknown>)[part];
    return undefined;
  }, namespace);
}

describe('originals messages', () => {
  it('declares the originals namespace before billing', () => {
    const order = Object.keys(messages);
    expect(order.indexOf('originals')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('originals')).toBeLessThan(order.indexOf('billing'));
  });

  it('has every originals message key', () => {
    for (const key of ORIGINAL_KEYS) {
      const value = read(messages.originals, key);
      expect(typeof value, `${key} must be a message string`).toBe('string');
      expect(String(value).trim().length, `${key} must not be empty`).toBeGreaterThan(0);
    }
  });
});
