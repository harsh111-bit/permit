import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { and, desc, eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from '@/db';
import { auditLog, rolePermissions } from '@/db/schema';
import { resetDemo } from '@/db/seed';
import { can, ForbiddenError, loadActor, LockoutError, requirePermission, setGrant } from '@/lib/authz';

beforeAll(async () => {
  await migrate(db, { migrationsFolder: './drizzle' });
});
beforeEach(async () => {
  await resetDemo(db);
});
afterAll(async () => {
  await pool.end();
});

const actor = async (id: string) => (await loadActor(db, id))!;

describe('loading an actor', () => {
  it('gives each seeded role exactly its grants', async () => {
    expect([...(await actor('asha')).permissions].sort()).toEqual([
      'audit.read', 'documents.create', 'documents.delete', 'documents.edit', 'documents.publish', 'documents.read', 'roles.manage',
    ]);
    expect([...(await actor('ravi')).permissions].sort()).toEqual(['documents.create', 'documents.edit', 'documents.read']);
    expect([...(await actor('meera')).permissions]).toEqual(['documents.read']);
  });

  it('returns null for an unknown user', async () => {
    expect(await loadActor(db, 'nobody')).toBeNull();
  });
});

describe('requirePermission', () => {
  it('lets a granted action through', async () => {
    await expect(requirePermission(db, await actor('ravi'), 'documents.edit')).resolves.toBeUndefined();
  });

  it('refuses and writes the denial to the audit log', async () => {
    const meera = await actor('meera');
    await expect(requirePermission(db, meera, 'documents.delete', 'document:1')).rejects.toBeInstanceOf(ForbiddenError);
    const [last] = await db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(1);
    expect(last).toMatchObject({ actorId: 'meera', action: 'documents.delete', outcome: 'denied', target: 'document:1' });
  });

  it('refuses a signed-out caller', async () => {
    await expect(requirePermission(db, null, 'documents.read')).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('granting and revoking', () => {
  it('applies on the next load, with no caching', async () => {
    const asha = await actor('asha');
    expect(can(await actor('ravi'), 'documents.publish')).toBe(false);
    await setGrant(db, asha, 'editor', 'documents.publish', true);
    expect(can(await actor('ravi'), 'documents.publish')).toBe(true);
    await setGrant(db, asha, 'editor', 'documents.publish', false);
    expect(can(await actor('ravi'), 'documents.publish')).toBe(false);
  });

  it('only a role with roles.manage can change grants', async () => {
    await expect(setGrant(db, await actor('ravi'), 'editor', 'documents.delete', true)).rejects.toBeInstanceOf(ForbiddenError);
    expect(can(await actor('ravi'), 'documents.delete')).toBe(false);
  });

  it('Admin has no hidden override: revoke a permission and Admin loses it too', async () => {
    const asha = await actor('asha');
    await setGrant(db, asha, 'admin', 'documents.delete', false);
    await expect(requirePermission(db, await actor('asha'), 'documents.delete')).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('blocks removing roles.manage from the last role that has it', async () => {
    await expect(setGrant(db, await actor('asha'), 'admin', 'roles.manage', false)).rejects.toBeInstanceOf(LockoutError);
    expect(can(await actor('asha'), 'roles.manage')).toBe(true);
  });

  it('allows it once another role also holds roles.manage', async () => {
    const asha = await actor('asha');
    await setGrant(db, asha, 'editor', 'roles.manage', true);
    await setGrant(db, asha, 'admin', 'roles.manage', false);
    expect(can(await actor('asha'), 'roles.manage')).toBe(false);
    expect(can(await actor('ravi'), 'roles.manage')).toBe(true);
  });

  it('two simultaneous revokes cannot remove the last two holders (race-free guard)', async () => {
    await setGrant(db, await actor('asha'), 'editor', 'roles.manage', true);
    const [asha, ravi] = [await actor('asha'), await actor('ravi')];
    // Each manager tries to remove roles.manage from the other role at the same moment.
    const results = await Promise.allSettled([
      setGrant(db, asha, 'editor', 'roles.manage', false),
      setGrant(db, ravi, 'admin', 'roles.manage', false),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const holders = await db.select().from(rolePermissions).where(eq(rolePermissions.permissionKey, 'roles.manage'));
    expect(holders).toHaveLength(1);
  });

  it('records grants and revokes in the audit log', async () => {
    await setGrant(db, await actor('asha'), 'viewer', 'audit.read', true);
    const [row] = await db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.action, 'permission.grant'), eq(auditLog.target, 'role:viewer')));
    expect(row).toMatchObject({ actorId: 'asha', outcome: 'allowed', detail: { permission: 'audit.read' } });
  });
});
