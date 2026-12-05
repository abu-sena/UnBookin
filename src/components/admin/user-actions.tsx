'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/layout/sheet';
import { grantAdminTemporaryPlan, setAdminUserDisabled } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';

const PLAN_CODES = ['pro_monthly', 'pro_yearly', 'byok_monthly', 'byok_yearly'] as const;

type UserActionsProps = {
  userId: string;
  disabled: boolean;
  /** An admin cannot disable themselves or another admin (enforced server-side too). */
  canDisable: boolean;
};

/** E16-02: grant a temporary plan and enable/disable an account with confirmation. */
export function UserActions({ userId, disabled, canDisable }: UserActionsProps) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [planCode, setPlanCode] = useState<(typeof PLAN_CODES)[number]>('pro_monthly');
  const [days, setDays] = useState('7');
  const [granting, setGranting] = useState(false);
  const [grantError, setGrantError] = useState<string | null>(null);
  const [grantMessage, setGrantMessage] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const parsedDays = Number(days);
  const daysValid = Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 90;

  async function submitGrant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (granting) return;
    setGrantError(null);
    setGrantMessage(null);
    if (!daysValid) {
      setGrantError(t('users.detail.grantDaysHint'));
      return;
    }
    setGranting(true);
    const result = await grantAdminTemporaryPlan({ userId, planCode, days: parsedDays });
    if (result.ok) {
      setGrantMessage(t('users.detail.grantSuccess'));
      router.refresh();
    } else {
      setGrantError(tErrors(adminErrorKey(result.error)));
    }
    setGranting(false);
  }

  async function toggleDisabled() {
    if (working) return;
    setWorking(true);
    setStatusError(null);
    setStatusMessage(null);
    const result = await setAdminUserDisabled({ userId, disabled: !disabled });
    if (result.ok) {
      setStatusMessage(
        disabled ? t('users.detail.enabledSuccess') : t('users.detail.disabledSuccess'),
      );
      setConfirmOpen(false);
      router.refresh();
    } else {
      setStatusError(tErrors(adminErrorKey(result.error)));
    }
    setWorking(false);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-4">
        <div>
          <h2 className="text-h3">{t('users.detail.grantTitle')}</h2>
          <p className="text-small text-text-muted">{t('users.detail.grantDescription')}</p>
        </div>
        <form onSubmit={submitGrant} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="grant-plan">{t('users.detail.grantPlan')}</Label>
            <select
              id="grant-plan"
              value={planCode}
              onChange={(event) => setPlanCode(event.target.value as (typeof PLAN_CODES)[number])}
              className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
            >
              {PLAN_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="grant-days">{t('users.detail.grantDays')}</Label>
            <input
              id="grant-days"
              name="days"
              type="number"
              min={1}
              max={90}
              value={days}
              onChange={(event) => setDays(event.target.value)}
              className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
            />
            <p className="text-caption text-text-muted">{t('users.detail.grantDaysHint')}</p>
          </div>
          {grantError ? (
            <p role="alert" className="text-danger text-small">
              {grantError}
            </p>
          ) : null}
          {grantMessage ? (
            <p role="status" className="text-success text-small">
              {grantMessage}
            </p>
          ) : null}
          <Button type="submit" className="min-h-11 w-fit" disabled={granting}>
            {granting ? t('users.detail.granting') : t('users.detail.grantSubmit')}
          </Button>
        </form>
      </section>

      <section className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-4">
        <div>
          <h2 className="text-h3">{t('users.detail.disableTitle')}</h2>
          <p className="text-small text-text-muted">{t('users.detail.disableDescription')}</p>
        </div>
        {statusError ? (
          <p role="alert" className="text-danger text-small">
            {statusError}
          </p>
        ) : null}
        {statusMessage ? (
          <p role="status" className="text-success text-small">
            {statusMessage}
          </p>
        ) : null}
        <Button
          type="button"
          variant={disabled ? 'outline' : 'destructive'}
          className="min-h-11 w-fit"
          disabled={!canDisable || working}
          onClick={() => setConfirmOpen(true)}
        >
          {disabled ? t('users.detail.enableButton') : t('users.detail.disableButton')}
        </Button>
      </section>

      <Sheet
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={disabled ? t('users.detail.enableButton') : t('users.detail.confirmTitle')}
        description={t('users.detail.confirmDescription')}
      >
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant={disabled ? 'default' : 'destructive'}
            className="min-h-11 w-full"
            disabled={working}
            onClick={() => void toggleDisabled()}
          >
            {working
              ? t('users.detail.disabling')
              : disabled
                ? t('users.detail.enableButton')
                : t('users.detail.confirmAction')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full"
            onClick={() => setConfirmOpen(false)}
          >
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
