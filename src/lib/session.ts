import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { db } from '@/db';
import { sessions } from '@/db/schema';
import { loadActor, type Actor } from './authz';

const COOKIE = 'permit_session';

/** Demo sign-in: no passwords, but a real server-side session with an unguessable id in an httpOnly cookie. */
export async function startSession(userId: string) {
  const id = randomBytes(32).toString('base64url');
  await db.insert(sessions).values({ id, userId });
  (await cookies()).set(COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function endSession() {
  const jar = await cookies();
  const id = jar.get(COOKIE)?.value;
  if (id) await db.delete(sessions).where(eq(sessions.id, id));
  jar.delete(COOKIE);
}

export async function currentActor(): Promise<Actor | null> {
  const id = (await cookies()).get(COOKIE)?.value;
  if (!id) return null;
  const [row] = await db.select({ userId: sessions.userId }).from(sessions).where(eq(sessions.id, id));
  return row ? loadActor(db, row.userId) : null;
}
