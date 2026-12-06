import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';

import id from '../../src/messages/id.json';
import {
  E2E_BYOK_LAST4,
  E2E_FIXTURE_BYOK_KEY,
  midtransGross,
  readLatestAiCall,
  readSubscriptions,
  resetBilling,
  sendSignedNotification,
  setLearnerPlan,
  setProviderMode,
} from './support/billing';
import { E2E_BASE_URL, readLearningSeed, type ColorSchemeName } from './support/config';
import { openDb, type Db } from './support/db';
import {
  ALL_EMAIL_PREFS,
  M9_ADMIN_BYOK_PREFIX,
  M9_ORIGINAL_PRICE,
  learningEmail,
  readAuditCount,
  readByokModelByModel,
  readByokModelPref,
  readEmailPrefs,
  readM9Seed,
  readModuleEstimatedMinutes,
  readNotificationByDedupe,
  readOriginalPayment,
  readOriginalPurchaseCount,
  readOriginalPublished,
  readProviderLastModel,
  readResendEmails,
  readSessionCount,
  readTakedownStatus,
  readUnbookTakenDown,
  readUnreadCount,
  readUserDisabledAt,
  resetAdminFixtures,
  resetLearnerM9,
  resetNotifications,
  resetResend,
  setEmailPrefs,
  triggerUnbookReadyNotification,
  type M9Seed,
} from './support/m9';
import { clearMentorThreads } from './support/mentor';
import { capture, expectNoHorizontalOverflow, signInWithSeed } from './support/ui';

/**
 * M9 e2e: Originals access/purchase, notifications + email + unsubscribe, BYOK
 * model choice, and the admin panel at 375 px in light and dark. Runs after M8
 * (`zz-`) and only touches the M9 seed rows and the fixture learner.
 *
 * Midtrans is the loopback fake; Resend is the loopback patched base URL. No
 * real email, payment, or provider request leaves the machine.
 */

const originalsCopy = id.originals;
const notificationsCopy = id.notifications;
const adminCopy = id.admin;
const byokCopy = id.byokSettings;
const billingCopy = id.billing;
const mentorCopy = id.mentor;
const notificationSettingsCopy = notificationsCopy.settings;

function fill(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function namePattern(value: string): RegExp {
  return new RegExp(`^${escapeRegExp(value).replace(/\s+/g, '\\s+')}$`);
}

function idr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

async function signIn(context: BrowserContext, token: string): Promise<void> {
  await context.addCookies([
    {
      name: 'authjs.session-token',
      value: token,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
      expires: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
    },
  ]);
}

function orderIdFrom(page: Page): string {
  const order = new URL(page.url()).searchParams.get('order');
  expect(order, 'order id in the return URL').toBeTruthy();
  return order!;
}

const buyButtonName = namePattern(
  fill(originalsCopy.detail.actions.buy, { price: idr(M9_ORIGINAL_PRICE) }),
);

async function openPaidOrder(page: Page, button: Locator): Promise<string> {
  await expect(button).toBeEnabled();
  await Promise.all([
    page.waitForURL(/\/settings\/langganan\?order=/, { timeout: 30_000 }),
    button.click(),
  ]);
  return orderIdFrom(page);
}

for (const scheme of ['light', 'dark'] as ColorSchemeName[]) {
  test.describe.serial(`M9 Originals, notifications, admin (${scheme}, 375px)`, () => {
    test.use({ colorScheme: scheme });
    let db: Db;
    let seed: M9Seed;
    let userId: string;
    let learnerEmail: string;

    test.beforeAll(async () => {
      db = openDb();
      seed = readM9Seed();
      const learning = readLearningSeed();
      userId = learning.userId;
      learnerEmail = learningEmail(learning.runId);
      await resetBilling(db, userId);
      await resetLearnerM9(
        db,
        userId,
        seed.publishedModules.map((module) => module.id),
      );
      await resetNotifications(db, userId, seed.secondUserId, seed.runId);
      await setEmailPrefs(db, userId, ALL_EMAIL_PREFS);
      await resetAdminFixtures(db, seed);
      await resetResend();
      await clearMentorThreads(db, userId);
      await setProviderMode('mentor-cite');
    });

    test.afterAll(async () => {
      await setProviderMode('mentor-cite').catch(() => undefined);
      await db.end();
    });

    test('public catalog, interest filter, sample, sitemap and robots', async ({ page }) => {
      const sitemap = await page.request.get('/sitemap.xml');
      expect(sitemap.status()).toBe(200);
      expect(await sitemap.text()).toContain(`${E2E_BASE_URL}/originals/${seed.publishedSlug}`);

      const robots = await page.request.get('/robots.txt');
      expect(robots.status()).toBe(200);
      expect(await robots.text()).toContain('/admin');

      await page.goto('/originals');
      await expect(page.getByRole('heading', { name: originalsCopy.catalog.title })).toBeVisible();
      await expect(page.getByRole('heading', { name: seed.publishedTitle })).toBeVisible();
      await expect(page.getByRole('heading', { name: seed.draftTitle })).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-01-catalog`);

      const filters = page.getByRole('navigation', { name: originalsCopy.catalog.filterLabel });
      const interestChip = filters.getByRole('link', { name: seed.interestName, exact: true });
      await expect(interestChip).toBeVisible();
      await Promise.all([
        page.waitForURL(
          (url) => url.pathname === '/originals' && url.searchParams.get('interest') === seed.interestSlug,
        ),
        interestChip.click(),
      ]);
      await expect(page.getByRole('heading', { name: seed.publishedTitle })).toBeVisible();
      await expect(page.getByRole('heading', { name: seed.draftTitle })).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-02-filter`);

      await page.goto(`/originals/${seed.publishedSlug}`);
      await expect(page.getByRole('heading', { name: seed.publishedTitle })).toBeVisible();
      await expect(page.getByText(originalsCopy.detail.sampleBadge).first()).toBeVisible();
      expect(await page.getByText(originalsCopy.detail.lockedBadge).count()).toBeGreaterThan(0);
      await expect(
        page.getByRole('link', { name: originalsCopy.detail.actions.signIn, exact: true }).first(),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-03-detail`);
    });

    test('a sample starts the first module and a locked module URL shows the paywall', async ({
      page,
      context,
    }) => {
      await signInWithSeed(context, readLearningSeed());
      await page.goto(`/originals/${seed.publishedSlug}`);
      const trySample = page.getByRole('button', {
        name: originalsCopy.detail.actions.trySample,
        exact: true,
      });
      await expect(trySample).toBeVisible();
      await Promise.all([
        page.waitForURL(new RegExp(`/unbook/${seed.publishedUnbookId}/module/`)),
        trySample.click(),
      ]);
      expect(page.url()).toContain(seed.publishedModules[0]!.id);
      await expect(page.getByRole('heading', { name: seed.publishedModules[0]!.title })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-04-sample-module`);

      await page.goto(`/unbook/${seed.publishedUnbookId}/module/${seed.publishedModules[1]!.id}`);
      await expect(
        page.getByRole('heading', { name: originalsCopy.lockedModule.title }),
      ).toBeVisible();
      await expect(page.getByText(originalsCopy.lockedModule.body)).toBeVisible();
      await expect(page.getByRole('button', { name: buyButtonName }).first()).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-05-locked-module`);
    });

    test('Pro opens every module without a per-Original purchase', async ({ page, context }) => {
      await resetBilling(db, userId);
      await resetLearnerM9(
        db,
        userId,
        seed.publishedModules.map((module) => module.id),
      );
      await setLearnerPlan(db, userId, 'pro_monthly', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
      await signInWithSeed(context, readLearningSeed());
      await page.goto(`/originals/${seed.publishedSlug}`);

      const start = page.getByRole('button', {
        name: originalsCopy.detail.actions.start,
        exact: true,
      });
      await expect(start).toBeVisible();
      expect(await page.getByRole('button', { name: buyButtonName }).count()).toBe(0);
      await Promise.all([
        page.waitForURL(new RegExp(`/unbook/${seed.publishedUnbookId}/module/`)),
        start.click(),
      ]);
      await expect(page.getByRole('heading', { name: seed.publishedModules[0]!.title })).toBeVisible();

      await page.goto(`/unbook/${seed.publishedUnbookId}/module/${seed.publishedModules[2]!.id}`);
      await expect(
        page.getByRole('heading', { name: originalsCopy.lockedModule.title }),
      ).toHaveCount(0);
      await expect(page.getByRole('heading', { name: seed.publishedModules[2]!.title })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-06-pro-full-access`);
    });

    test('freelancer buys one Original with signed settlement and keeps lifetime access', async ({
      page,
      context,
    }) => {
      await resetBilling(db, userId);
      await resetLearnerM9(
        db,
        userId,
        seed.publishedModules.map((module) => module.id),
      );
      await signInWithSeed(context, readLearningSeed());
      await page.goto(`/originals/${seed.publishedSlug}`);

      const orderId = await openPaidOrder(page, page.getByRole('button', { name: buyButtonName }).last());
      const panel = page.locator('[data-phase]');
      await expect(panel.getByText(billingCopy.langganan.order.waitingTitle)).toBeVisible();
      const pending = await readOriginalPayment(db, userId, orderId);
      expect(pending?.kind).toBe('original');
      expect(pending?.ref_id).toBe(seed.publishedOriginalId);
      expect(pending?.amount_idr).toBe(M9_ORIGINAL_PRICE);
      expect(pending?.status).toBe('pending');
      await capture(page, `m9-${scheme}-07-purchase-pending`);

      expect(
        await sendSignedNotification({
          orderId,
          grossAmount: midtransGross(M9_ORIGINAL_PRICE),
          transactionStatus: 'settlement',
          fraudStatus: 'accept',
        }),
      ).toBe(200);
      await expect(panel).toHaveAttribute('data-phase', 'paid', { timeout: 20_000 });
      await expect(panel.getByText(billingCopy.langganan.order.paidTitle)).toBeVisible();
      await expect
        .poll(() => readOriginalPurchaseCount(db, userId, seed.publishedOriginalId))
        .toBe(1);
      const paid = await readOriginalPayment(db, userId, orderId);
      expect(paid?.status).toBe('paid');
      expect(paid?.paid_at).not.toBeNull();

      expect(
        await sendSignedNotification({
          orderId,
          grossAmount: midtransGross(M9_ORIGINAL_PRICE),
          transactionStatus: 'settlement',
          fraudStatus: 'accept',
        }),
      ).toBe(200);
      expect(await readOriginalPurchaseCount(db, userId, seed.publishedOriginalId)).toBe(1);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-08-purchase-paid`);

      const back = panel.getByRole('link', {
        name: fill(billingCopy.langganan.order.backTo, { path: `/originals/${seed.publishedSlug}` }),
      });
      await Promise.all([
        page.waitForURL(`**/originals/${seed.publishedSlug}`),
        back.click(),
      ]);
      const continueButton = page.getByRole('button', {
        name: originalsCopy.detail.actions.continue,
        exact: true,
      });
      await expect(continueButton).toBeVisible();
      await Promise.all([
        page.waitForURL(new RegExp(`/unbook/${seed.publishedUnbookId}/module/`)),
        continueButton.click(),
      ]);
      await expect(page.getByRole('heading', { name: seed.publishedModules[0]!.title })).toBeVisible();
      await expectNoHorizontalOverflow(page);
    });

    test('bell, marks, email preference, Resend metadata and one-click unsubscribe', async ({
      page,
      context,
    }) => {
      await setEmailPrefs(db, userId, ALL_EMAIL_PREFS);
      await resetNotifications(db, userId, seed.secondUserId, seed.runId);
      await resetResend();
      await signInWithSeed(context, readLearningSeed());
      await page.goto('/home');

      const bell = page.getByTestId('notification-bell');
      await expect(bell).toHaveAttribute(
        'aria-label',
        fill(notificationsCopy.ui.bellAriaCount, { count: 4 }),
      );
      await bell.click();
      const sheet = page.getByRole('dialog').filter({ hasText: notificationsCopy.ui.title });
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole('img', { name: notificationsCopy.ui.unread })).toHaveCount(4);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-09-notification-bell`);

      await sheet.getByRole('button', { name: notificationsCopy.ui.markAllRead }).click();
      await expect.poll(() => readUnreadCount(db, userId)).toBe(0);
      await expect(sheet.getByRole('img', { name: notificationsCopy.ui.unread })).toHaveCount(0);

      await page.goto('/settings/notifikasi');
      const unbookReadySwitch = page.getByRole('switch', {
        name: notificationSettingsCopy.kinds.unbookReady,
      });
      await expect(unbookReadySwitch).toHaveAttribute('aria-checked', 'true');
      await unbookReadySwitch.click();
      await expect
        .poll(async () => (await readEmailPrefs(db, userId)).emailUnbookReady)
        .toBe(false);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-10-email-settings-off`);

      await resetResend();
      triggerUnbookReadyNotification(seed.notifyOffUnbookId);
      await expect
        .poll(
          async () =>
            (await readNotificationByDedupe(
              db,
              userId,
              'unbook_ready',
              `unbook_ready:${seed.notifyOffUnbookId}`,
            ))?.email_status,
        )
        .toBe('skipped');
      expect(await readResendEmails()).toHaveLength(0);

      await unbookReadySwitch.click();
      await expect
        .poll(async () => (await readEmailPrefs(db, userId)).emailUnbookReady)
        .toBe(true);
      await resetResend();
      triggerUnbookReadyNotification(seed.notifyOnUnbookId);
      await expect
        .poll(
          async () =>
            (await readNotificationByDedupe(
              db,
              userId,
              'unbook_ready',
              `unbook_ready:${seed.notifyOnUnbookId}`,
            ))?.email_status,
        )
        .toBe('sent');

      const emails = await readResendEmails();
      expect(emails).toHaveLength(1);
      const email = emails[0]!;
      expect(email.to).toContain(learnerEmail);
      expect(email.subject).toBe(
        fill(notificationsCopy.unbook_ready.emailSubject, {
          title: seed.notifyOnUnbookTitle,
        }),
      );
      expect(email.listUnsubscribe).toMatch(/^<https?:\/\/localhost:3110\/api\/notifications\/unsubscribe\?token=/);
      expect(email.unsubscribeUrl).toMatch(/^https?:\/\/localhost:3110\/api\/notifications\/unsubscribe\?token=/);
      await capture(page, `m9-${scheme}-11-email-settings-on`);

      await page.goto(email.unsubscribeUrl!);
      await expect(page).toHaveURL(/\/berhenti-langganan\?status=ok$/);
      await expect(page.getByText(notificationsCopy.unsubscribePage.ok)).toBeVisible();
      await expect
        .poll(async () => (await readEmailPrefs(db, userId)).emailUnbookReady)
        .toBe(false);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-12-unsubscribe-ok`);

      await page.goto('/berhenti-langganan?status=invalid');
      await expect(page.getByText(notificationsCopy.unsubscribePage.invalid)).toBeVisible();
    });

    test('BYOK key and mentor model pick travel to the provider request', async ({ page, context }) => {
      await db`delete from byok_keys where user_id = ${userId}`;
      await setLearnerPlan(db, userId, 'byok_monthly', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
      await signInWithSeed(context, readLearningSeed());
      await page.goto('/settings/model-ai');

      await page.locator('#byok-manual-key').fill(E2E_FIXTURE_BYOK_KEY);
      await page.getByRole('button', { name: byokCopy.saveKey, exact: true }).click();
      await expect(page.getByText(fill(byokCopy.status.connected, { last4: E2E_BYOK_LAST4 }))).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-13-byok-connected`);

      const mentorModel = page.locator('#byok-model-mentor');
      await expect(mentorModel).toBeVisible();
      await mentorModel.selectOption({ label: seed.byokMentorLabel });
      await expect
        .poll(() => readByokModelPref(db, userId, 'mentor'))
        .toBe(seed.byokMentorModelId);

      const learning = readLearningSeed();
      await page.goto(`/unbook/${learning.unbookId}`);
      await page.getByRole('button', { name: mentorCopy.button, exact: true }).click();
      const sheet = page
        .getByRole('dialog')
        .filter({ has: page.getByRole('button', { name: mentorCopy.close, exact: true }) });
      await expect(sheet).toBeVisible();
      const input = sheet.getByRole('textbox', { name: mentorCopy.placeholder });
      await expect(input).toBeEnabled();
      await input.fill('Apa ide besar dari bacaan ini?');
      await sheet.getByRole('button', { name: mentorCopy.send, exact: true }).click();
      await expect(sheet.getByText(/Pemimpin terbaik membangun sistem/).first()).toBeVisible({
        timeout: 20_000,
      });
      await expect.poll(() => readProviderLastModel()).toBe(seed.byokMentorModel);
      await expect
        .poll(async () => (await readLatestAiCall(db, userId, 'mentor_chat'))?.model)
        .toBe(seed.byokMentorModel);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-14-byok-mentor-model`);
    });

    test('a non-admin gets 404 from the admin panel', async ({ page, context }) => {
      await signIn(context, seed.secondSessionToken);
      const response = await page.goto('/admin');
      expect([200, 404]).toContain(response?.status());
      await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
      const users = await page.goto('/admin/pengguna');
      expect([200, 404]).toContain(users?.status());
      await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
    });

    test('admin dashboard, search, and temporary plan grant', async ({ page, context }) => {
      await signIn(context, seed.adminSessionToken);
      await page.goto('/admin');
      await expect(page.getByRole('heading', { name: adminCopy.dashboard.title })).toBeVisible();
      await expect(page.getByRole('link', { name: adminCopy.nav.users, exact: true })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-15-admin-dashboard`);

      await page.goto('/admin/pengguna');
      await page.locator('#admin-user-search').fill(seed.secondEmail);
      await page.getByRole('button', { name: adminCopy.common.search, exact: true }).click();
      const row = page.getByRole('row', { name: new RegExp(escapeRegExp(seed.secondEmail)) });
      await expect(row).toBeVisible();
      await row.getByRole('link', { name: adminCopy.users.view, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/admin/pengguna/${seed.secondUserId}$`));

      await page.locator('#grant-plan').selectOption('pro_monthly');
      await page.locator('#grant-days').fill('7');
      await page.getByRole('button', { name: adminCopy.users.detail.grantSubmit, exact: true }).click();
      await expect(page.getByText(adminCopy.users.detail.grantSuccess)).toBeVisible();
      await expect
        .poll(async () => (await readSubscriptions(db, seed.secondUserId))[0]?.plan_code)
        .toBe('pro_monthly');
      expect(await readAuditCount(db, 'subscription.grant')).toBeGreaterThan(0);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-16-admin-grant`);
    });

    test('admin disables the second learner and resolves a takedown', async ({ page, context }) => {
      await signIn(context, seed.adminSessionToken);
      await page.goto(`/admin/pengguna/${seed.secondUserId}`);
      await page.getByRole('button', { name: adminCopy.users.detail.disableButton, exact: true }).click();
      const confirm = page.getByRole('dialog').filter({ hasText: adminCopy.users.detail.confirmTitle });
      await expect(confirm).toBeVisible();
      await confirm
        .getByRole('button', { name: adminCopy.users.detail.confirmAction, exact: true })
        .click();
      await expect(page.getByText(adminCopy.users.detail.disabledSuccess)).toBeVisible();
      await expect.poll(() => readUserDisabledAt(db, seed.secondUserId)).not.toBeNull();
      expect(await readSessionCount(db, seed.secondUserId)).toBe(0);
      expect(await readAuditCount(db, 'user.disable')).toBeGreaterThan(0);

      await page.goto('/admin/laporan');
      const report = page
        .locator('li')
        .filter({ hasText: seed.takedownTitle })
        .filter({ hasText: seed.takedownUnbookId });
      await expect(report).toBeVisible();
      await report
        .getByRole('button', { name: adminCopy.takedowns.takeDown, exact: true })
        .click();
      await expect(report.getByText(adminCopy.takedowns.takeDownConfirmTitle)).toBeVisible();
      await report
        .getByRole('button', { name: adminCopy.takedowns.takeDownConfirmAction, exact: true })
        .click();
      await expect(report.getByText(adminCopy.takedowns.takenDownSuccess)).toBeVisible();
      await expect.poll(() => readTakedownStatus(db, seed.takedownRequestId)).toBe('resolved');
      await expect.poll(() => readUnbookTakenDown(db, seed.takedownUnbookId)).not.toBeNull();
      expect(await readAuditCount(db, 'unbook.take_down')).toBeGreaterThan(0);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-17-admin-takedown`);
    });

    test('admin publishes an Original, edits a module, and adds a BYOK model', async ({ page, context }) => {
      await signIn(context, seed.adminSessionToken);
      await page.goto(`/admin/originals/${seed.draftOriginalId}`);
      await expect(page.getByRole('heading', { name: seed.draftTitle })).toBeVisible();
      await page.getByRole('button', { name: adminCopy.originals.detail.publish, exact: true }).click();
      await expect(
        page.getByRole('button', { name: adminCopy.originals.detail.unpublish, exact: true }),
      ).toBeVisible();
      await expect.poll(() => readOriginalPublished(db, seed.draftOriginalId)).toBe(true);
      expect(await readAuditCount(db, 'original.publish')).toBeGreaterThan(0);

      await page.goto('/originals');
      await expect(page.getByRole('heading', { name: seed.draftTitle })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-18-published-catalog`);

      await page.goto(`/admin/originals/${seed.publishedOriginalId}`);
      const firstModule = seed.publishedModules[0]!;
      const form = page.locator('form').filter({ has: page.locator(`#minutes-${firstModule.id}`) });
      const minutes = form.locator(`#minutes-${firstModule.id}`);
      const before = await readModuleEstimatedMinutes(db, firstModule.id);
      await minutes.fill('2');
      await form.getByRole('button', { name: adminCopy.originals.moduleEditor.save, exact: true }).click();
      await expect(form.getByText(adminCopy.originals.moduleEditor.invalidField).first()).toBeVisible();
      expect(await readModuleEstimatedMinutes(db, firstModule.id)).toBe(before);

      await minutes.fill('7');
      await form.getByRole('button', { name: adminCopy.originals.moduleEditor.save, exact: true }).click();
      await expect(form.getByText(adminCopy.originals.moduleEditor.success)).toBeVisible();
      await expect.poll(() => readModuleEstimatedMinutes(db, firstModule.id)).toBe(7);

      await page.goto('/admin/model-ai');
      const model = `${M9_ADMIN_BYOK_PREFIX}${seed.runId}-${scheme}`;
      const label = `Model Admin ${scheme} ${seed.runId}`;
      await page.locator('#byok-model').fill(model);
      await page.locator('#byok-label').fill(label);
      await page.getByRole('button', { name: adminCopy.ai.byok.add, exact: true }).click();
      await expect(page.getByText(label, { exact: false })).toBeVisible();
      await expect.poll(async () => (await readByokModelByModel(db, model))?.label).toBe(label);
      expect(await readAuditCount(db, 'byok_model.create')).toBeGreaterThan(0);
      await expectNoHorizontalOverflow(page);
      await capture(page, `m9-${scheme}-19-admin-model-ai`);
    });
  });
}
