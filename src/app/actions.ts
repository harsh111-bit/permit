'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { resetDemo } from '@/db/seed';
import { audit, loadActor } from '@/lib/authz';
import { USERS } from '@/lib/catalog';
import { endSession, startSession } from '@/lib/session';

export async function signInAs(userId: string) {
  if (!USERS.some((u) => u.id === userId)) throw new Error('Unknown demo user');
  await startSession(userId);
  const actor = await loadActor(db, userId);
  if (actor) await audit(db, actor, 'session.start', `user:${userId}`);
  redirect('/app');
}

export async function signOut() {
  await endSession();
  redirect('/');
}

export async function resetDemoAction() {
  await resetDemo(db);
  revalidatePath('/', 'layout');
}
