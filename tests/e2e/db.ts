import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../../src/db/schema';
import { resetDemo } from '../../src/db/seed';

const url = process.env.TEST_DATABASE_URL ?? 'postgres://postgres@localhost:5433/permit_test';

export async function withDb<T>(fn: (db: ReturnType<typeof drizzle<typeof schema>>) => Promise<T>) {
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  try {
    return await fn(drizzle(pool, { schema }));
  } finally {
    await pool.end();
  }
}

export const reset = () => withDb((db) => resetDemo(db as never));
