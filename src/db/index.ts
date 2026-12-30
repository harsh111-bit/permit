import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema';

const globalForDb = globalThis as unknown as { permitPool?: pg.Pool };

export const pool =
  globalForDb.permitPool ??
  new pg.Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://postgres@localhost:5433/permit',
    max: Number(process.env.DB_POOL_MAX ?? 5),
  });
if (process.env.NODE_ENV !== 'production') globalForDb.permitPool = pool;

export const db = drizzle(pool, { schema });
export type DB = typeof db;
export { schema };
