import { describe, expect, it } from 'vitest';
import messages from '@/messages/id.json';

function get(path: string): unknown {
  return path.split('.').reduce<unknown>((node, key) => {
    if (node && typeof node === 'object' && key in node) {
      return (node as Record<string, unknown>)[key];
    }
    return undefined;
  }, messages);
}

const REQUIRED = [
  'admin.meta.title',
  'admin.nav.adminLink',
  'admin.nav.dashboard',
  'admin.nav.users',
  'admin.nav.originals',
  'admin.nav.catalog',
  'admin.nav.aiModels',
  'admin.nav.takedowns',
  'admin.nav.failedUnbooks',
  'admin.common.cancel',
  'admin.common.active',
  'admin.common.inactive',
  'admin.common.up',
  'admin.common.down',
  'admin.common.success',
  'admin.users.title',
  'admin.users.detail.grantDaysHint',
  'admin.users.detail.grantSubmit',
  'admin.users.detail.confirmAction',
  'admin.originals.moduleEditor.invalidField',
  'admin.originals.moduleEditor.invalidJson',
  'admin.originals.moduleEditor.save',
  'admin.originals.detail.publish',
  'admin.originals.detail.notReady',
  'admin.catalog.fields.code',
  'admin.catalog.plans.priceNote',
  'admin.ai.byok.category',
  'admin.ai.byok.model',
  'admin.ai.byok.delete',
  'admin.ai.byok.add',
  'admin.takedowns.takeDown',
  'admin.takedowns.takeDownConfirmAction',
  'admin.takedowns.rejectConfirmAction',
  'admin.failed.title',
  'admin.failed.empty',
  'admin.failed.next',
];

describe('admin messages', () => {
  it('defines every key used by the admin UI', () => {
    for (const path of REQUIRED) {
      expect(typeof get(path), path).toBe('string');
      expect((get(path) as string).length, path).toBeGreaterThan(0);
    }
  });

  it('keeps the admin namespace before adminErrors', () => {
    const keys = Object.keys(messages);
    expect(keys.indexOf('admin')).toBeGreaterThanOrEqual(0);
    expect(keys.indexOf('admin')).toBeLessThan(keys.indexOf('adminErrors'));
  });
});
