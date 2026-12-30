import Link from 'next/link';
import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { rolePermissions } from '@/db/schema';
import { USERS, ROLES } from '@/lib/catalog';
import { currentActor } from '@/lib/session';
import { resetDemoAction, signInAs } from './actions';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [grants, actor] = await Promise.all([
    db.select().from(rolePermissions).orderBy(asc(rolePermissions.permissionKey)),
    currentActor(),
  ]);
  const byRole = (roleId: string) => grants.filter((g) => g.roleId === roleId).map((g) => g.permissionKey);

  return (
    <div className="wrap">
      <section className="hero">
        <div className="eyebrow">Permit · live demo</div>
        <h1>Roles and permissions, enforced on the server.</h1>
        <p className="lede">
          Sign in as any of three people with one click. The app changes with their role, every action is checked on the
          server, and an Admin can grant or revoke a permission and see it apply on the very next click.
        </p>
        {actor && (
          <p style={{ marginTop: 16 }}>
            Signed in as <b>{actor.name}</b> ({actor.roleName}). <Link href="/app">Continue →</Link>
          </p>
        )}
      </section>

      <div className="personas">
        {USERS.map((u) => {
          const role = ROLES.find((r) => r.id === u.roleId)!;
          const perms = byRole(u.roleId);
          return (
            <article className="persona" key={u.id}>
              <header>
                <div className={`avatar ${u.roleId}`} aria-hidden>
                  {u.name.split(' ').map((p) => p[0]).join('')}
                </div>
                <div>
                  <h2>{u.name}</h2>
                  <div className="sub">
                    {role.name} · {u.title}
                  </div>
                </div>
              </header>
              <ul className="chips" aria-label={`${role.name} permissions`}>
                {perms.length ? perms.map((p) => <li className="chip" key={p}>{p}</li>) : <li className="chip">no permissions</li>}
              </ul>
              <form action={signInAs.bind(null, u.id)}>
                <button className="btn primary" data-testid={`login-${u.id}`}>
                  Sign in as {u.name.split(' ')[0]}
                </button>
              </form>
            </article>
          );
        })}
      </div>

      <h2 style={{ fontSize: 18 }}>What to try</h2>
      <ol className="tries">
        <li>
          Sign in as <b>Meera (Viewer)</b>. No edit buttons, no drafts. Use <b>“Try anyway”</b> to call a hidden action and watch the server refuse it.
        </li>
        <li>
          Sign in as <b>Asha (Admin)</b>, open <b>Roles</b> and grant <code>documents.publish</code> to Editor.
        </li>
        <li>
          Switch to <b>Ravi (Editor)</b>. The Publish button is there now, with no redeploy and no new sign-in.
        </li>
        <li>
          Open the <b>Audit log</b> as Asha. Every change and every refused attempt is recorded.
        </li>
      </ol>

      <footer className="foot">
        <span>
          Built by <a href="https://github.com/harsh111-bit">Harsh Chaudhary</a> ·{' '}
          <a href="https://github.com/harsh111-bit/permit">Source on GitHub</a> · Next.js 15, PostgreSQL, Drizzle
        </span>
        <form action={resetDemoAction}>
          <button className="btn ghost" data-testid="reset-demo">Reset demo data</button>
        </form>
      </footer>
    </div>
  );
}
