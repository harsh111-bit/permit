import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { auditLog, users } from '@/db/schema';
import { ForbiddenError, requirePermission } from '@/lib/authz';
import { currentActor } from '@/lib/session';
import { Forbidden } from '@/components/Forbidden';

const fmt = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Kolkata' });

export default async function AuditPage() {
  const actor = await currentActor();
  try {
    await requirePermission(db, actor, 'audit.read', 'page:/app/audit');
  } catch (e) {
    if (e instanceof ForbiddenError) return <Forbidden permission="audit.read" />;
    throw e;
  }
  const rows = await db
    .select({ id: auditLog.id, at: auditLog.at, action: auditLog.action, outcome: auditLog.outcome, target: auditLog.target, detail: auditLog.detail, actor: users.name })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorId))
    .orderBy(desc(auditLog.id))
    .limit(200);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Audit log</h1>
          <p>Every permission change, every write and every refused attempt, newest first.</p>
        </div>
      </div>
      <section className="panel matrix-wrap">
        {rows.length === 0 ? (
          <p className="muted">Nothing yet. Try some actions as different people.</p>
        ) : (
          <table data-testid="audit-table">
            <thead>
              <tr><th>When (IST)</th><th>Who</th><th>Action</th><th>Outcome</th><th>Target</th><th>Detail</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="muted" style={{ whiteSpace: 'nowrap' }}>{fmt.format(r.at)}</td>
                  <td>{r.actor ?? 'Signed out'}</td>
                  <td className="mono">{r.action}</td>
                  <td><span className={`outcome ${r.outcome}`}>{r.outcome}</span></td>
                  <td className="mono">{r.target}</td>
                  <td className="mono">{r.detail ? Object.entries(r.detail).map(([k, v]) => `${k}: ${String(v)}`).join(', ') : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
