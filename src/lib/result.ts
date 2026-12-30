import { ForbiddenError, LockoutError, ValidationError } from './authz';

export type ActionResult = { ok: true; message: string } | { ok: false; error: string; refusedBy?: 'server' } | null;

/** Turns permission and lockout errors into a message the page can show, and lets anything else surface as a bug. */
export async function guarded(fn: () => Promise<string>): Promise<ActionResult> {
  try {
    return { ok: true, message: await fn() };
  } catch (err) {
    if (err instanceof ForbiddenError) return { ok: false, error: `Refused by the server: ${err.message}`, refusedBy: 'server' };
    if (err instanceof LockoutError || err instanceof ValidationError) return { ok: false, error: err.message };
    throw err;
  }
}
