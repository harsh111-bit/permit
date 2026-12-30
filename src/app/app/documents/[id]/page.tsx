import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { documents, users } from '@/db/schema';
import { can, ForbiddenError, requirePermission } from '@/lib/authz';
import type { Permission } from '@/lib/catalog';
import { currentActor } from '@/lib/session';
import { ActionButton } from '@/components/ActionButton';
import { DocumentForm } from '@/components/DocumentForm';
import { Forbidden } from '@/components/Forbidden';
import { deleteDocument, publishDocument, updateDocument } from '../actions';

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const actor = await currentActor();
  try {
    await requirePermission(db, actor, 'documents.read', `document:${id}`);
  } catch (e) {
    if (e instanceof ForbiddenError) return <Forbidden permission="documents.read" />;
    throw e;
  }

  const [doc] = await db
    .select({ id: documents.id, title: documents.title, body: documents.body, status: documents.status, author: users.name })
    .from(documents)
    .innerJoin(users, eq(users.id, documents.authorId))
    .where(eq(documents.id, id));
  if (!doc) notFound();
  if (doc.status === 'draft' && !can(actor, 'documents.edit')) return <Forbidden permission="documents.edit" />;

  const missing = (['documents.edit', 'documents.publish', 'documents.delete'] as Permission[]).filter((p) => !can(actor, p));

  return (
    <>
      <p style={{ margin: '0 0 12px' }}>
        <Link href="/app">← Documents</Link>
      </p>
      <div className="page-head">
        <div>
          <h1>{doc.title}</h1>
          <p>
            By {doc.author} · <span className={`status ${doc.status}`} data-testid="doc-status">{doc.status}</span>
          </p>
        </div>
        <div className="row">
          {can(actor, 'documents.publish') && doc.status === 'draft' && (
            <ActionButton action={publishDocument.bind(null, id)} label="Publish" variant="primary" testId="publish" />
          )}
          {can(actor, 'documents.delete') && (
            <ActionButton action={deleteDocument.bind(null, id)} label="Delete" variant="danger" testId="delete" />
          )}
        </div>
      </div>

      <section className="panel">
        {can(actor, 'documents.edit') ? (
          <DocumentForm
            action={updateDocument.bind(null, id)}
            submitLabel="Save changes"
            initial={{ title: doc.title, body: doc.body }}
            testId="edit-form"
          />
        ) : (
          <div className="doc-body" data-testid="doc-body">{doc.body}</div>
        )}
      </section>

      {missing.length > 0 && (
        <section className="probe-panel" data-testid="probe-panel">
          <h2>Server check</h2>
          <p>
            Your role is missing {missing.map((m, i) => <span key={m}>{i ? ', ' : ''}<code>{m}</code></span>)}, so those buttons are
            hidden. These call the very same server actions anyway, the way a hand-crafted request would. The server re-checks
            every call and refuses.
          </p>
          <div className="row">
            {missing.includes('documents.publish') && (
              <ActionButton action={publishDocument.bind(null, id)} label="Try publishing anyway" variant="probe" testId="probe-publish" />
            )}
            {missing.includes('documents.delete') && (
              <ActionButton action={deleteDocument.bind(null, id)} label="Try deleting anyway" variant="probe" testId="probe-delete" />
            )}
          </div>
        </section>
      )}
    </>
  );
}
