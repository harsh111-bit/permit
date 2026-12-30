import { and, count, eq, sql } from 'drizzle-orm';
import type { DB } from '@/db';
import { auditLog, rolePermissions, roles, users } from '@/db/schema';
import { PERMISSIONS, type Permission } from './catalog';

export class ForbiddenError extends Error {
  constructor(public permission: Permission) {
    super(`You don't have the "${permission}" permission.`);
    this.name = 'ForbiddenError';
  }
}

export interface Actor {
  id: string;
  name: string;
  title: string;
  roleId: string;
  roleName: string;
  permissions: Set<Permission>;
}

const KNOWN = new Set<string>(PERMISSIONS.map((p) => p.key));

/** Loads a user and their role's permissions fresh from the database. Never cached, so a revoke applies on the next request. */
export async function loadActor(db: DB, userId: string): Promise<Actor | null> {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      title: users.title,
      roleId: users.roleId,
      roleName: roles.name,
      permission: rolePermissions.permissionKey,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, users.roleId))
    .where(eq(users.id, userId));
  if (rows.length === 0) return null;
  const { id, name, title, roleId, roleName } = rows[0];
  const permissions = new Set(
    rows.map((r) => r.permission).filter((p): p is Permission => !!p && KNOWN.has(p)),
  );
  return { id, name, title, roleId, roleName, permissions };
}

export function can(actor: Actor | null, permission: Permission): boolean {
  return !!actor && actor.permissions.has(permission);
}

/**
 * The server-side gate. Every mutation and every protected page calls this.
 * Denials are written to the audit log, so attempts that the UI would never offer still leave a trace.
 */
export async function requirePermission(db: DB, actor: Actor | null, permission: Permission, target?: string) {
  if (can(actor, permission)) return;
  await db.insert(auditLog).values({
    actorId: actor?.id ?? null,
    action: permission,
    outcome: 'denied',
    target: target ?? null,
  });
  throw new ForbiddenError(permission);
}

export async function audit(
  db: DB,
  actor: Actor,
  action: string,
  target?: string,
  detail?: Record<string, unknown>,
) {
  await db.insert(auditLog).values({ actorId: actor.id, action, outcome: 'allowed', target: target ?? null, detail });
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class LockoutError extends Error {
  constructor() {
    super('At least one role must keep "Change role permissions", or nobody could ever change permissions again.');
    this.name = 'LockoutError';
  }
}

/** Grants or revokes one permission on one role, with a guard against locking everyone out. */
export async function setGrant(db: DB, actor: Actor | null, roleId: string, permission: Permission, granted: boolean) {
  await requirePermission(db, actor, 'roles.manage', `role:${roleId}`);
  if (!KNOWN.has(permission)) throw new Error(`Unknown permission ${permission}`);

  await db.transaction(async (tx) => {
    if (granted) {
      await tx.insert(rolePermissions).values({ roleId, permissionKey: permission }).onConflictDoNothing();
    } else {
      if (permission === 'roles.manage') {
        // Serialise concurrent revokes of roles.manage so two admins can't each remove the "other" last holder.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('permit:roles.manage'))`);
        const [{ n }] = await tx
          .select({ n: count() })
          .from(rolePermissions)
          .where(eq(rolePermissions.permissionKey, 'roles.manage'));
        const holdsIt = await tx
          .select()
          .from(rolePermissions)
          .where(and(eq(rolePermissions.roleId, roleId), eq(rolePermissions.permissionKey, 'roles.manage')));
        if (holdsIt.length && n <= 1) throw new LockoutError();
      }
      await tx
        .delete(rolePermissions)
        .where(and(eq(rolePermissions.roleId, roleId), eq(rolePermissions.permissionKey, permission)));
    }
    await tx.insert(auditLog).values({
      actorId: actor!.id,
      action: granted ? 'permission.grant' : 'permission.revoke',
      outcome: 'allowed',
      target: `role:${roleId}`,
      detail: { permission },
    });
  });
}
