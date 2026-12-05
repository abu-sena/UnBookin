export type InterestItem = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  sortOrder: number;
};

export type DomainItem = {
  id: string;
  interestId: string;
  name: string;
  slug: string;
  sortOrder: number;
};

export type BadgeItem = {
  id: string;
  name: string;
  slug: string;
  tier: 'bronze' | 'silver' | 'gold';
  rule: unknown;
};

export type MissionItem = {
  id: string;
  title: string;
  slug: string;
  type: 'learn' | 'review' | 'apply';
  target: number;
  xpReward: number;
};

export type PlanItem = {
  id: string;
  code: string;
  name: string;
  priceIdr: number;
  interval: string;
  isActive: boolean;
  limits: unknown;
};
