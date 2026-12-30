import { db } from '@/db';
import { rolePermissions, users } from '@/db/schema';
import { ForbiddenError, requirePermission } from '@/lib/authz';
import { PERMISSIONS, ROLES } from '@/lib/catalog';
import { currentActor } from '@/lib/session';
import { ActionButton } from '@/components/ActionButton';
import { Forbidden } from '@/components/Forbidden';
import { toggleGrant } from './actions';

export default async function RolesPage() {
  const actor = await currentActor();
  try {
    await requirePermission(db, actor, 'roles.manage', 'page:/app/roles');
  } catch (e) {
    if (e instanceof ForbiddenError) return <Forbidden permission="roles.manage" />;
    throw e;
  }
  const [grants, people] = await Promise.all([db.select().from(rolePermissions), db.select().from(users)]);
  const has = (roleId: string, key: string) => grants.some((g) => g.roleId === roleId && g.permissionKey === key);
  const groups = [...new Set(PERMISSIONS.map((p) => p.group))];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Roles and permissions</h1>
          <p>Every grant is explicit. Admin has no hidden override: it can do exactly what is ticked here.</p>
        </div>
      </div>
      <p className="callout">
        Changes apply on the next request for everyone with that role, with no redeploy and no new sign-in. Removing{' '}
        <code>roles.manage</code> from the last role that has it is blocked, so nobody can lock the workspace.
      </p>
      <section className="panel matrix-wrap">
        <table className="matrix" data-testid="matrix">
          <thead>
            <tr>
              <th scope="col">Permission</th>
              {ROLES.map((r) => (
                <th scope="col" className="cell" key={r.id}>
                  {r.name}
                  <div style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>
                    {people.filter((u) => u.roleId === r.id).map((u) => u.name.split(' ')[0]).join(', ')}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Group key={g} group={g} has={has} />
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function Group({ group, has }: { group: string; has: (r: string, k: string) => boolean }) {
  return (
    <>
      <tr className="group">
        <td colSpan={ROLES.length + 1}>{group}</td>
      </tr>
      {PERMISSIONS.filter((p) => p.group === group).map((p) => (
        <tr key={p.key}>
          <td>
            <div style={{ fontWeight: 600 }}>{p.label}</div>
            <code>{p.key}</code>
          </td>
          {ROLES.map((r) => {
            const on = has(r.id, p.key);
            return (
              <td className="cell" key={r.id}>
                <ToggleCell roleId={r.id} perm={p.key} on={on} />
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

function ToggleCell({ roleId, perm, on }: { roleId: string; perm: (typeof PERMISSIONS)[number]['key']; on: boolean }) {
  return (
    <ActionButton
      action={toggleGrant.bind(null, roleId, perm, !on)}
      label={on ? '✓ Granted' : 'Grant'}
      variant={on ? 'secondary' : 'ghost'}
      testId={`toggle-${roleId}-${perm}`}
      ariaLabel={`${on ? 'Revoke' : 'Grant'} ${perm} ${on ? 'from' : 'to'} ${roleId}`}
      compact
    />
  );
}
