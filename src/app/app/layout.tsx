import Link from 'next/link';
import { redirect } from 'next/navigation';
import { can } from '@/lib/authz';
import { USERS } from '@/lib/catalog';
import { currentActor } from '@/lib/session';
import { resetDemoAction, signInAs, signOut } from '../actions';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const actor = await currentActor();
  if (!actor) redirect('/');

  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/" className="brand">Permit</Link>
          <nav className="nav" aria-label="Main">
            <Link href="/app">Documents</Link>
            {/* Locked links stay visible on purpose: following one shows the server refusing it. */}
            <Link href="/app/roles" className={can(actor, 'roles.manage') ? '' : 'locked'}>Roles</Link>
            <Link href="/app/audit" className={can(actor, 'audit.read') ? '' : 'locked'}>Audit log</Link>
          </nav>
          <div className="who">
            <span className="name" data-testid="whoami">{actor.name}</span>
            <span className="role-badge">{actor.roleName}</span>
            <div className="switcher" aria-label="Switch demo user">
              {USERS.filter((u) => u.id !== actor.id).map((u) => (
                <form key={u.id} action={signInAs.bind(null, u.id)}>
                  <button className="btn" data-testid={`switch-${u.id}`}>{u.name.split(' ')[0]}</button>
                </form>
              ))}
            </div>
            <form action={signOut}>
              <button className="btn ghost">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <div className="yourperms">
        <div className="wrap">
          <span className="muted">Your permissions:</span>
          <ul className="chips" data-testid="my-permissions">
            {[...actor.permissions].sort().map((p) => <li className="chip" key={p}>{p}</li>)}
            {actor.permissions.size === 0 && <li className="chip">none</li>}
          </ul>
          <form action={resetDemoAction} style={{ marginLeft: 'auto' }}>
            <button className="btn ghost" style={{ padding: '2px 8px', fontSize: 13 }}>Reset demo</button>
          </form>
        </div>
      </div>
      <main className="app">
        <div className="wrap">{children}</div>
      </main>
    </>
  );
}
