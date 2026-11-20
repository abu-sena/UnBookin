import { vi } from 'vitest';

type Row = unknown;

export type FakeRecords = {
  selects: { table: unknown }[];
  inserts: { table: unknown; values: unknown }[];
  updates: { table: unknown; set: unknown }[];
  deletes: { table: unknown }[];
  transactions: number;
};

function createFakeDb() {
  const queue: Row[][] = [];
  const records: FakeRecords = {
    selects: [],
    inserts: [],
    updates: [],
    deletes: [],
    transactions: 0,
  };

  const next = (): Row[] => queue.shift() ?? [];

  const select = vi.fn((columns?: unknown) => {
    void columns;
    const builder: Record<string, unknown> = {};
    const chain = () => builder;
    builder.from = (table: unknown) => {
      records.selects.push({ table });
      return builder;
    };
    builder.innerJoin = chain;
    builder.leftJoin = chain;
    builder.where = chain;
    builder.groupBy = chain;
    builder.orderBy = chain;
    builder.limit = chain;
    builder.for = () => Promise.resolve(next());
    builder.then = (resolve: (v: unknown[]) => unknown) => Promise.resolve(next()).then(resolve);
    return builder;
  });

  const insert = vi.fn((table: unknown) => ({
    values: (values: unknown) => {
      records.inserts.push({ table, values });
      return {
        returning: () => Promise.resolve(next()),
        onConflictDoUpdate: () => Promise.resolve(next()),
        onConflictDoNothing: () => Promise.resolve(next()),
        then: (resolve: (v: unknown[]) => unknown) => Promise.resolve(next()).then(resolve),
      };
    },
  }));

  const update = vi.fn((table: unknown) => ({
    set: (values: unknown) => {
      records.updates.push({ table, set: values });
      const query = {
        where: () => query,
        returning: () => Promise.resolve(next()),
        then: (resolve: (v: unknown[]) => unknown) => Promise.resolve(next()).then(resolve),
      };
      return query;
    },
  }));

  const del = vi.fn((table: unknown) => ({
    where: () => ({
      // recorded here so callers can assert the deleted table
      ...(records.deletes.push({ table }), {}),
      returning: () => Promise.resolve(next()),
      then: (resolve: (v: unknown[]) => unknown) => Promise.resolve(next()).then(resolve),
    }),
  }));

  const api = { select, insert, update, delete: del } as Record<string, unknown>;
  api.transaction = vi.fn(async (callback: (tx: unknown) => unknown) => {
    records.transactions += 1;
    return callback(api);
  });

  return {
    db: api,
    queue(...rows: Row[][]) {
      queue.push(...rows);
      return this;
    },
    reset() {
      queue.length = 0;
      records.selects.length = 0;
      records.inserts.length = 0;
      records.updates.length = 0;
      records.deletes.length = 0;
      records.transactions = 0;
      select.mockClear();
      insert.mockClear();
      update.mockClear();
      del.mockClear();
      (api.transaction as ReturnType<typeof vi.fn>).mockClear();
    },
    records,
  };
}

export const fake = createFakeDb();
