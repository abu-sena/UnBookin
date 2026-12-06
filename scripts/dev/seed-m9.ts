#!/usr/bin/env node
/**
 * M9 e2e fixture for Originals, notifications/email and the admin panel.
 * Builds on top of the learning seed and only writes to the local TEST
 * database:
 *
 *  - one fixture admin with a session and two ready Unbooks (published + draft),
 *  - two published/draft Originals,
 *  - two learner-ready Unbooks used by the email tests (`on` / `off`),
 *  - one takedown target and a pending takedown request,
 *  - two admin-allowed BYOK models (module writing + mentor),
 *  - a throwaway second learner used for the admin 404 / disable checks.
 *
 * `--notify-unbook-ready <id>` calls the real `notify()` for the fixture
 * learner and prints only its result. `--cleanup` removes every row created
 * here. No email address or body is ever logged. Never reads `.env.local`.
 *
 * Usage: tsx scripts/dev/seed-m9.ts [--cleanup | --notify-unbook-ready <id>]
 */

import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import postgres from 'postgres';

import { readLearningSeed } from '../../tests/e2e/support/config';
import {
  E2E_ADMIN_EMAIL,
  M9_ADMIN_BYOK_PREFIX,
  M9_AUTH_FILE_PATH,
  M9_MODULES,
  M9_ORIGINAL_PRICE,
  readM9Seed,
  type M9Seed,
} from '../../tests/e2e/support/m9';
import { assertLocalTestDatabase } from '../../tests/e2e/support/guards';

type Sql = ReturnType<typeof postgres>;
type Tx = postgres.TransactionSql<Record<string, never>>;
type DbLike = Sql | Tx;

function openSql(): Sql {
  const url = assertLocalTestDatabase(process.env.DATABASE_URL);
  return postgres(url, { max: 2, onnotice: () => undefined });
}

function runSuffix(): string {
  return `${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;
}

function token(): string {
  return randomBytes(32).toString('base64url');
}

async function createUser(
  sql: DbLike,
  input: { name: string; email: string; role: 'user' | 'admin' },
): Promise<{ id: string; sessionToken: string }> {
  const rows = await sql<{ id: string }[]>`
    insert into users (name, email, role) values (${input.name}, ${input.email}, ${input.role})
    returning id
  `;
  const userId = rows[0]!.id;
  await sql`
    insert into profiles (user_id, display_name, timezone, onboarded_at)
    values (${userId}, ${input.name}, 'Asia/Jakarta', now())
  `;
  await sql`insert into notification_prefs (user_id) values (${userId})`;
  const sessionToken = token();
  await sql`
    insert into sessions (session_token, user_id, expires)
    values (${sessionToken}, ${userId}, now() + interval '24 hours')
  `;
  return { id: userId, sessionToken };
}

async function createUnbook(
  sql: DbLike,
  input: { userId: string; interestId: string; title: string; modules: number },
): Promise<{ id: string; modules: { id: string; title: string; estimatedMinutes: number }[] }> {
  const rows = await sql<{ id: string }[]>`
    insert into unbooks (user_id, title, interest_id, status, module_count, completed_at)
    values (${input.userId}, ${input.title}, ${input.interestId}, 'ready', ${input.modules}, now())
    returning id
  `;
  const unbookId = rows[0]!.id;
  const modules: { id: string; title: string; estimatedMinutes: number }[] = [];
  for (let index = 0; index < input.modules; index += 1) {
    const fixture = M9_MODULES[index];
    if (!fixture) throw new Error(`Missing module fixture at index ${index}.`);
    const created = await sql<{ id: string }[]>`
      insert into modules (unbook_id, sort_order, title, summary, content, estimated_minutes)
      values (
        ${unbookId}, ${index}, ${fixture.title}, ${fixture.summary},
        ${JSON.stringify(fixture.content)}::jsonb, ${fixture.estimatedMinutes}
      )
      returning id
    `;
    modules.push({
      id: created[0]!.id,
      title: fixture.title,
      estimatedMinutes: fixture.estimatedMinutes,
    });
  }
  return { id: unbookId, modules };
}

async function seed(): Promise<void> {
  const sql = openSql();
  const runId = runSuffix();
  const learning = readLearningSeed();
  try {
    const seedData = await sql.begin(async (tx) => {
      // A fixed admin email must be unique; a previous failed run may have left it.
      await tx`delete from users where email = ${E2E_ADMIN_EMAIL}`;
      await tx`delete from byok_models where model like ${`${M9_ADMIN_BYOK_PREFIX}%`}`;

      const admin = await createUser(tx, {
        name: 'E2E Admin',
        email: E2E_ADMIN_EMAIL,
        role: 'admin',
      });
      const second = await createUser(tx, {
        name: 'E2E Second Learner',
        email: `e2e-m9-second-${runId}@example.test`,
        role: 'user',
      });

      const interestSlug = `e2e-m9-${runId}`;
      const interestRows = await tx<{ id: string }[]>`
        insert into interests (slug, name, description, color_token, sort_order)
        values (
          ${interestSlug}, ${'Minat Original E2E'},
          ${'Minat sementara dari seed-m9.'}, ${'chart-1'}, ${0}
        )
        returning id
      `;
      const interestId = interestRows[0]!.id;

      const publishedUnbook = await createUnbook(tx, {
        userId: admin.id,
        interestId,
        title: `Unbook Original E2E ${runId}`,
        modules: M9_MODULES.length,
      });
      const draftUnbook = await createUnbook(tx, {
        userId: admin.id,
        interestId,
        title: `Unbook Draf E2E ${runId}`,
        modules: 0,
      });

      const publishedRows = await tx<{ id: string }[]>`
        insert into originals (
          slug, title, author_name, description, interest_id, price_idr,
          is_published, unbook_id, sample_module_count
        ) values (
          ${`e2e-original-${runId}`}, ${`Original Uji E2E ${runId}`}, ${'Penulis Uji'},
          ${'Original sementara untuk pengujian akses modul dan pembelian.'},
          ${interestId}, ${M9_ORIGINAL_PRICE}, true, ${publishedUnbook.id}, 1
        )
        returning id
      `;
      const draftRows = await tx<{ id: string }[]>`
        insert into originals (
          slug, title, author_name, description, interest_id, price_idr,
          is_published, unbook_id, sample_module_count
        ) values (
          ${`e2e-draft-${runId}`}, ${`Original Draf E2E ${runId}`}, ${'Penulis Uji'},
          ${'Original draf untuk pengujian publikasi admin.'},
          ${interestId}, ${39_000}, false, ${draftUnbook.id}, 1
        )
        returning id
      `;
      await tx`
        update unbooks set original_id = ${publishedRows[0]!.id}
        where id = ${publishedUnbook.id}
      `;
      await tx`
        update unbooks set original_id = ${draftRows[0]!.id}
        where id = ${draftUnbook.id}
      `;

      const notifyOff = await createUnbook(tx, {
        userId: learning.userId,
        interestId,
        title: `Unbook Email Mati E2E ${runId}`,
        modules: 0,
      });
      const notifyOn = await createUnbook(tx, {
        userId: learning.userId,
        interestId,
        title: `Unbook Email Hidup E2E ${runId}`,
        modules: 0,
      });
      const takedownTitle = `Unbook Diturunkan E2E ${runId}`;
      const takedownUnbook = await createUnbook(tx, {
        userId: learning.userId,
        interestId,
        title: takedownTitle,
        modules: 0,
      });

      const requestRows = await tx<{ id: string }[]>`
        insert into takedown_requests (
          reporter_name, reporter_email, work_title, description, target_ref, status
        ) values (
          ${'Pelapor E2E'}, ${`e2e-reporter-${runId}@example.test`},
          ${takedownTitle},
          ${'Laporan hak cipta sementara untuk pengujian admin.'},
          ${takedownUnbook.id}, 'pending'
        )
        returning id
      `;

      const moduleModel = `fixture/m9-e2e-module-model-${runId}`;
      const mentorModel = `fixture/m9-e2e-mentor-model-${runId}`;
      const moduleLabel = `Model Modul E2E ${runSuffix()}`;
      const mentorLabel = `Model Mentor E2E ${runSuffix()}`;
      const moduleRows = await tx<{ id: string }[]>`
        insert into byok_models (category, model, label, is_active, sort_order)
        values ('module_writing', ${moduleModel}, ${moduleLabel}, true, 0)
        returning id
      `;
      const mentorRows = await tx<{ id: string }[]>`
        insert into byok_models (category, model, label, is_active, sort_order)
        values ('mentor', ${mentorModel}, ${mentorLabel}, true, 0)
        returning id
      `;

      const data: M9Seed = {
        runId,
        adminEmail: E2E_ADMIN_EMAIL,
        adminUserId: admin.id,
        adminSessionToken: admin.sessionToken,
        secondUserId: second.id,
        secondSessionToken: second.sessionToken,
        secondEmail: `e2e-m9-second-${runId}@example.test`,
        interestId,
        interestSlug,
        interestName: 'Minat Original E2E',
        publishedOriginalId: publishedRows[0]!.id,
        publishedSlug: `e2e-original-${runId}`,
        publishedTitle: `Original Uji E2E ${runId}`,
        publishedUnbookId: publishedUnbook.id,
        publishedModules: publishedUnbook.modules,
        draftOriginalId: draftRows[0]!.id,
        draftSlug: `e2e-draft-${runId}`,
        draftTitle: `Original Draf E2E ${runId}`,
        draftUnbookId: draftUnbook.id,
        notifyOffUnbookId: notifyOff.id,
        notifyOffUnbookTitle: `Unbook Email Mati E2E ${runId}`,
        notifyOnUnbookId: notifyOn.id,
        notifyOnUnbookTitle: `Unbook Email Hidup E2E ${runId}`,
        takedownUnbookId: takedownUnbook.id,
        takedownTitle,
        takedownRequestId: requestRows[0]!.id,
        byokModuleModelId: moduleRows[0]!.id,
        byokModuleModel: moduleModel,
        byokModuleLabel: moduleLabel,
        byokMentorModelId: mentorRows[0]!.id,
        byokMentorModel: mentorModel,
        byokMentorLabel: mentorLabel,
      };
      return data;
    });

    await mkdir(dirname(M9_AUTH_FILE_PATH), { recursive: true });
    await writeFile(M9_AUTH_FILE_PATH, `${JSON.stringify(seedData, null, 2)}\n`, 'utf8');
    console.log(`Seeded M9 fixture for learner ${learning.runId} (run ${runId}).`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function cleanup(): Promise<void> {
  if (!existsSync(M9_AUTH_FILE_PATH)) {
    console.log('No M9 fixture file to clean up.');
    return;
  }
  const sql = openSql();
  const seed = readM9Seed();
  const learning = readLearningSeed();
  try {
    await sql`delete from takedown_requests where id = ${seed.takedownRequestId}`;
    await sql`
      delete from byok_models
      where model in (${seed.byokModuleModel}, ${seed.byokMentorModel})
         or model like ${`${M9_ADMIN_BYOK_PREFIX}%`}
    `;
    await sql`
      delete from original_purchases
      where user_id = ${learning.userId}
        and original_id in (${seed.publishedOriginalId}, ${seed.draftOriginalId})
    `;
    await sql`
      delete from payments
      where user_id = ${learning.userId} and kind = 'original'
    `;
    await sql`
      delete from originals
      where id in (${seed.publishedOriginalId}, ${seed.draftOriginalId})
    `;
    await sql`delete from users where id = ${seed.secondUserId}`;
    await sql`delete from users where email = ${E2E_ADMIN_EMAIL}`;
    await sql`
      delete from unbooks
      where id in (${seed.notifyOffUnbookId}, ${seed.notifyOnUnbookId}, ${seed.takedownUnbookId})
    `;
    await sql`
      delete from notifications
      where user_id in (${learning.userId}, ${seed.secondUserId})
    `;
    await sql`delete from byok_model_prefs where user_id = ${learning.userId}`;
    await sql`delete from interests where id = ${seed.interestId}`;
    console.log(`Removed M9 fixture for learner ${learning.runId}.`);
  } finally {
    await sql.end({ timeout: 5 });
    await rm(M9_AUTH_FILE_PATH, { force: true });
  }
}

async function notifyUnbookReady(unbookId: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(unbookId)) throw new Error('Invalid Unbook id.');
  const learning = readLearningSeed();
  readM9Seed();
  const { notify } = await import('@/lib/notify');
  const result = await notify(learning.userId, { kind: 'unbook_ready', unbookId });
  console.log(JSON.stringify(result));
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--cleanup')) {
    await cleanup();
    return;
  }
  const notifyIndex = args.indexOf('--notify-unbook-ready');
  if (notifyIndex >= 0) {
    const unbookId = args[notifyIndex + 1];
    if (!unbookId) throw new Error('--notify-unbook-ready requires an Unbook id.');
    await notifyUnbookReady(unbookId);
    return;
  }
  if (existsSync(M9_AUTH_FILE_PATH)) await cleanup();
  await seed();
}

const cleanupMode = process.argv.slice(2).includes('--cleanup');
main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(
      `${cleanupMode ? 'cleanup' : 'seed'} failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    );
    process.exit(1);
  },
);
