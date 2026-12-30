import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { documents, users } from '@/db/schema';
import { can, requirePermission, ForbiddenError } from '@/lib/authz';
import { currentActor } from '@/lib/session';
import { DocumentForm } from '@/components/DocumentForm';
import { Forbidden } from '@/components/Forbidden';
import { createDocument } from './documents/actions';

export default async function DocumentsPage() {
  const actor = await currentActor();
  try {
    await requirePermission(db, actor, 'documents.read', 'page:/app');
  } catch (e) {
    if (e instanceof ForbiddenError) return <Forbidden permission="documents.read" />;
    throw e;
  }
  const seeDrafts = can(actor, 'documents.edit');
  const rows = await db
    .select({ id: documents.id, title: documents.title, status: documents.status, updatedAt: documents.updatedAt, author: users.name })
    .from(documents)
    .innerJoin(users, eq(users.id, documents.authorId))
    .where(seeDrafts ? undefined : eq(documents.status, 'published'))
    .orderBy(desc(documents.updatedAt));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Documents</h1>
          <p>{seeDrafts ? 'Drafts and published documents.' : 'Published documents only. Drafts need documents.edit.'}</p>
        </div>
      </div>
      <div className="grid2">
        <section className="panel" aria-label="Document list">
          {rows.length === 0 ? (
            <p className="muted">No documents yet.</p>
          ) : (
            <ul className="doclist" data-testid="doc-list">
              {rows.map((d) => (
                <li key={d.id}>
                  <Link href={`/app/documents/${d.id}`}>
                    <span>
                      <span className="t">{d.title}</span>{' '}
                      <span className={`status ${d.status}`}>{d.status}</span>
                    </span>
                    <span className="m">{d.author}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel" aria-label="New document">
          <h2 style={{ fontSize: 16, marginTop: 0 }}>New document</h2>
          {can(actor, 'documents.create') ? (
            <DocumentForm action={createDocument} submitLabel="Create draft" testId="create-form" />
          ) : (
            <p className="muted" data-testid="no-create">
              Your role can&apos;t create documents. An Admin can grant <code>documents.create</code> on the Roles page.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
