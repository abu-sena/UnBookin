import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import messages from '@/messages/id.json';

vi.mock('@/lib/admin/actions', () => ({ editPlan: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { CatalogPlans } from '@/components/admin/catalog-plans';
import type { PlanItem } from '@/components/admin/catalog-types';
import { renderWithIntl } from './helpers';

const t = messages.admin.catalog;

const PLAN: PlanItem = {
  id: 'plan-1',
  code: 'pro_monthly',
  name: 'Pro Bulanan',
  priceIdr: 59000,
  interval: 'month',
  isActive: true,
  limits: { unbooksPerMonth: 10 },
};

afterEach(cleanup);

describe('CatalogPlans', () => {
  it('keeps the plan code read-only', () => {
    renderWithIntl(<CatalogPlans items={[PLAN]} />);
    expect(screen.getByLabelText(t.fields.code)).toHaveAttribute('readonly');
  });

  it('explains that prices stay controlled by the pricing config', () => {
    renderWithIntl(<CatalogPlans items={[PLAN]} />);
    expect(screen.getByText(t.plans.priceNote)).toBeInTheDocument();
  });
});
