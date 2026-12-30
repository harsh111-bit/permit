# Permit

[![CI](https://github.com/harsh111-bit/permit/actions/workflows/ci.yml/badge.svg)](https://github.com/harsh111-bit/permit/actions/workflows/ci.yml)

**Roles and grantable permissions for a Next.js app, enforced on the server, with an audit log.**

**[Live demo →](https://permit-demo-pi.vercel.app)**: sign in as an Admin, Editor or Viewer with one click. No sign-up.

## What to try

1. Sign in as **Meera (Viewer)**. There are no edit buttons and no drafts. Open a document and press **"Try deleting anyway"**. The page calls the real server action directly, and the server refuses.
2. Sign in as **Asha (Admin)**, open **Roles** and grant `documents.publish` to **Editor**.
3. Switch to **Ravi (Editor)**. The Publish button is now there, with no redeploy and no new sign-in.
4. Open the **Audit log** as Asha. Every grant, every write and every refused attempt is listed.

## How it works

- **Every protected page and every server action calls `requirePermission()`.** Hiding a button is only a convenience; the server makes the decision on every request.
- **Permissions are loaded fresh on each request** from `role_permissions`, so a revoke applies on the next click, even for someone who is already signed in.
- **No role is special-cased in code.** Admin is simply the role that has every box ticked. Untick one and Admin loses it too; there's a test for exactly that.
- **Refusals are audited.** A denied attempt writes an `audit_log` row with who, what and which target.
- **Lockout protection.** Removing `roles.manage` from the last role that has it is refused. Two admins revoking at the same moment are serialised with a PostgreSQL advisory lock, so they can't each remove "the other" last holder.

```ts
// src/app/app/documents/actions.ts
export async function publishDocument(id: number) {
  return guarded(async () => {
    const actor = await currentActor();
    await requirePermission(db, actor, 'documents.publish', `document:${id}`); // throws, and logs, if not allowed
    await db.update(documents).set({ status: 'published' }).where(eq(documents.id, id));
    await audit(db, actor!, 'documents.publish', `document:${id}`);
    return 'Published.';
  });
}
```

## Decisions and trade-offs

- **Explicit grants rather than a role hierarchy.** "Admin can do everything" checks are simple at first, but they are how permissions quietly spread. Explicit grants mean the Roles screen is the single source of truth, and adding a permission is one line in `catalog.ts` plus one check.
- **Permissions read from the database on every request rather than stored in the session or a JWT.** It costs one indexed query per request. In return, revokes apply immediately, and there is no stale token to wait out.
- **Server-side sessions rather than a signed cookie.** The cookie holds only a random id, so there is no signing secret to manage, and signing out deletes the session on the server.
- **Denials are logged in the same place as successful actions.** One table answers both "who changed this?" and "who tried to?"
- **The lockout guard uses an advisory lock.** Without it, two simultaneous revokes can both pass the "is someone else still a manager?" check. The unit suite includes that race; with the lock removed, it fails.
- **Scope.** A real product would add per-user overrides, resource ownership (edit only your own documents) and real sign-in. The `requirePermission` boundary stays the same when those are added.

## Tests

- **12 unit tests** cover the permission core against a real PostgreSQL database: grants, revokes, the absence of an Admin override, audit of refusals, lockout protection and the concurrent-revoke race.
- **7 end-to-end tests** run in Playwright against a production build, with a real browser and a real database. They cover:
  - Viewer restrictions;
  - hidden actions refused on the server;
  - locked pages opened directly;
  - a live grant taking effect;
  - a live revoke taking effect;
  - lockout protection;
  - creating a draft.

```bash
docker run -d -p 5433:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16
createdb -h localhost -p 5433 -U postgres permit && createdb -h localhost -p 5433 -U postgres permit_test
npm install
npm run db:migrate          # migrations + demo data
npm run dev                 # http://localhost:3000
npm test                    # unit tests
npm run build && npx playwright install chromium && npm run test:e2e
```

## Stack

Next.js 15 (App Router, server actions, React 19) · PostgreSQL · Drizzle ORM · Vitest · Playwright · GitHub Actions · Vercel + Neon

## License

MIT © Harsh Chaudhary
