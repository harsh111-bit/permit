import { sql } from 'drizzle-orm';
import type { DB } from './index';
import { auditLog, documents, permissions, rolePermissions, roles, users } from './schema';
import { DEFAULT_GRANTS, PERMISSIONS, ROLES, USERS } from '@/lib/catalog';

const SAMPLE_DOCS = [
  {
    title: 'Q1 content plan',
    body: 'Three long-form guides, one case study a month, and a refresh of the onboarding emails.',
    status: 'published' as const,
    authorId: 'asha',
  },
  {
    title: 'Style guide: numbers and dates',
    body: 'Spell out one to nine, use numerals from 10. Write dates as 4 January 2027.',
    status: 'published' as const,
    authorId: 'ravi',
  },
  {
    title: 'Draft: launch announcement',
    body: 'Embargoed until the pricing page is live. Needs a quote from the product lead.',
    status: 'draft' as const,
    authorId: 'ravi',
  },
];

/** Restores the demo to its starting state. Sessions survive because user ids never change. */
export async function resetDemo(db: DB) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('permit:reset'))`);
    await tx.delete(auditLog);
    await tx.delete(documents);
    await tx.delete(rolePermissions);
    await tx.insert(roles).values([...ROLES]).onConflictDoUpdate({
      target: roles.id,
      set: { name: sql`excluded.name`, description: sql`excluded.description` },
    });
    await tx.insert(permissions).values([...PERMISSIONS]).onConflictDoUpdate({
      target: permissions.key,
      set: { label: sql`excluded.label`, group: sql`excluded.group` },
    });
    await tx.insert(users).values([...USERS]).onConflictDoUpdate({
      target: users.id,
      set: { name: sql`excluded.name`, title: sql`excluded.title`, roleId: sql`excluded.role_id` },
    });
    await tx.insert(rolePermissions).values(
      Object.entries(DEFAULT_GRANTS).flatMap(([roleId, keys]) => keys.map((permissionKey) => ({ roleId, permissionKey }))),
    );
    await tx.insert(documents).values(SAMPLE_DOCS);
  });
}
