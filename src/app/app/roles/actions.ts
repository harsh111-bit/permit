'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { setGrant } from '@/lib/authz';
import { PERMISSIONS, type Permission } from '@/lib/catalog';
import { guarded, type ActionResult } from '@/lib/result';
import { currentActor } from '@/lib/session';

export async function toggleGrant(roleId: string, permission: Permission, grant: boolean, _prev: ActionResult): Promise<ActionResult> {
  if (!PERMISSIONS.some((p) => p.key === permission)) throw new Error('Unknown permission');
  return guarded(async () => {
    const actor = await currentActor();
    await setGrant(db, actor!, roleId, permission, grant);
    revalidatePath('/app', 'layout');
    return grant ? 'Granted.' : 'Revoked.';
  });
}
