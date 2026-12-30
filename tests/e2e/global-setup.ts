import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { reset, withDb } from './db';

export default async function globalSetup() {
  await withDb((db) => migrate(db, { migrationsFolder: './drizzle' }));
  await reset();
}
