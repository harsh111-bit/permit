'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { audit, requirePermission, ValidationError } from '@/lib/authz';
import { guarded, type ActionResult } from '@/lib/result';
import { currentActor } from '@/lib/session';

function text(form: FormData, key: string, max: number) {
  const v = String(form.get(key) ?? '').trim();
  if (!v) throw new ValidationError(`Please fill in the ${key}.`);
  return v.slice(0, max);
}

export async function createDocument(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let newId: number | undefined;
  const res = await guarded(async () => {
    const actor = await currentActor();
    await requirePermission(db, actor, 'documents.create');
    const [doc] = await db
      .insert(documents)
      .values({ title: text(form, 'title', 120), body: text(form, 'body', 4000), authorId: actor!.id })
      .returning({ id: documents.id });
    await audit(db, actor!, 'documents.create', `document:${doc.id}`);
    newId = doc.id;
    return 'Created.';
  });
  if (newId) redirect(`/app/documents/${newId}`);
  return res;
}

export async function updateDocument(id: number, _prev: ActionResult, form: FormData): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await currentActor();
    await requirePermission(db, actor, 'documents.edit', `document:${id}`);
    await db
      .update(documents)
      .set({ title: text(form, 'title', 120), body: text(form, 'body', 4000), updatedAt: new Date() })
      .where(eq(documents.id, id));
    await audit(db, actor!, 'documents.edit', `document:${id}`);
    revalidatePath('/app', 'layout');
    return 'Saved.';
  });
}

export async function publishDocument(id: number, _prev: ActionResult): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await currentActor();
    await requirePermission(db, actor, 'documents.publish', `document:${id}`);
    await db
      .update(documents)
      .set({ status: 'published', updatedAt: new Date() })
      .where(and(eq(documents.id, id), eq(documents.status, 'draft')));
    await audit(db, actor!, 'documents.publish', `document:${id}`);
    revalidatePath('/app', 'layout');
    return 'Published.';
  });
}

export async function deleteDocument(id: number, _prev: ActionResult): Promise<ActionResult> {
  const res = await guarded(async () => {
    const actor = await currentActor();
    await requirePermission(db, actor, 'documents.delete', `document:${id}`);
    await db.delete(documents).where(eq(documents.id, id));
    await audit(db, actor!, 'documents.delete', `document:${id}`);
    return 'Deleted.';
  });
  if (res?.ok) {
    revalidatePath('/app', 'layout');
    redirect('/app');
  }
  return res;
}
