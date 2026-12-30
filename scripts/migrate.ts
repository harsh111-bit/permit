/** Applies migrations, then seeds the demo if the database is empty. Runs on every Vercel build. */
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from '../src/db';
import { roles } from '../src/db/schema';
import { resetDemo } from '../src/db/seed';

async function main() {
  await migrate(db, { migrationsFolder: './drizzle' });
  const existing = await db.select().from(roles).limit(1);
  if (existing.length === 0) {
    await resetDemo(db);
    console.log('Seeded demo data.');
  }
  console.log('Database ready.');
  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
