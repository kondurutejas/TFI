# TFI on Vercel

Use a new project named `tfi` (lowercase). Keep United TFI branding and existing hosts intact. A generated Vercel URL is an origin. The owner needs a Cloudflare Access protected hostname to sign in. Do not assume a particular domain is available.

## Public site

To open the site to everyone, set `PUBLIC_SITE=1`. The Cloudflare Access values (`ACCESS_*`) and hostname below are then not needed. `BASE_URL` may be left out: the site uses Vercel's `VERCEL_PROJECT_PRODUCTION_URL`. Set it if you add your own domain.

## Preserve data before switching

1. Identify the authoritative source with the owner. Check whether the live host uses Turso or a mounted SQLite volume. The laptop database may contain separate data. Never overwrite either or merge conflicting IDs automatically.
2. Rehearse on a separate private clone. Before final cutover pause writes on the old host and take a fresh provider backup or a SQLite online backup. For a local SQLite source, run from the project root with a new private directory outside the repository.

   ```sh
   umask 077
   backup_dir=$(mktemp -d "$HOME/tfi-backup.XXXXXXXX")
   sqlite3 -readonly data/united-tfi.db ".backup '$backup_dir/source.db'"
   sqlite3 -readonly "$backup_dir/source.db" 'PRAGMA integrity_check; PRAGMA foreign_key_check;'
   ```

   Expect ok and no foreign key violations. Never copy a live .db alone while WAL is active. Keep backups private. For an existing Turso primary, reuse it after backup or restore a verified clone. For SQLite, import the snapshot into an empty Turso database with `turso db create <unused-name> --from-file "$backup_dir/source.db"`. Stop on conflicts or missing migration history.
3. With the intended target's TURSO_DATABASE_URL (libsql:// host) and TURSO_AUTH_TOKEN securely injected into a trusted shell, run `npm run migrate -- --remote` once. Never run against an unidentified target. No automatic import or migrations occur inside the function. Migration 005 adds two tables and indexes. Compare schema_migrations, fans, users, sessions, messages, votes and reports row counts and representative records against the frozen source. Verify integrity and test restore before switching.

## Deploy only after approval

1. Run `npm ci` and `npm test` on Node 24. In a clean, reviewed working copy without an existing .vercel link, run `vercel login` if needed, then `vercel link`. Choose the intended team, decline linking an existing project, enter tfi, and use ./ with framework Other and Node 24.x. Stop if the name is taken. Keep vercel.json overrides. Do not import a Git repository if automatic deployment is unwanted.
2. In Project Settings → Environment Variables set Production values privately. Use TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, STATE_SECRET (one stable random 32-byte secret shared across instances), BASE_URL (exact protected HTTPS origin), ACCESS_ISSUER, ACCESS_AUDIENCE and ACCESS_OWNER_SUB. Preserve existing owner policy. Leave PUBLIC_SITE unset. Use CLIENT_IP_HEADER=x-vercel-forwarded-for only after confirming edge handling and which proxy IP arrives. Do not trust arbitrary forwarded headers. Carry over OWNER_EMAILS, MOD_TOKEN, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, X_CLIENT_ID and X_CLIENT_SECRET only as applicable. Never upload local env files. Use isolated data, credentials and Access audience for previews.
3. Verify the protected hostname, TLS and Access coverage before directing users there. Register the protected origin plus /auth/google/callback and /auth/x/callback with enabled providers. A new hostname requires fresh sign-in. Guest cookies cannot follow across unrelated domains. Claim valued guest identities on the original hostname before switching.
4. Treat the first deployment as production. After approval run `vercel deploy --prod` from the linked root. Record the actual assigned URL. Check /healthz, then verify unsigned requests to /, /api/me, /css/site.css, /portraits/photos/nani.webp and /og/home.png cannot read content through any alias. Verify owner MFA and denial of another identity. Check authenticated assets, PNG text, signup, sign-in, posts, votes, moderation, logout and persistence across cold starts. Confirm no shared caching. Only then switch traffic and resume writes.
5. If checks fail, keep traffic on the original host. After new writes, pause both hosts and reconcile data before reverting to any older snapshot. Retain backups and the old environment until verified.

## Operational limits

The Node function uses synchronous remote libSQL calls. Measure latency and database write load near the primary. Rate limits and five-minute visitor counts share keyed hashes. Presence counts authorized dynamic requests including errors, and cleanup runs on later traffic. Each instance retains its own disposable preview cache, renderer lock, JWT cache and concurrency guard. Configure edge protection separately if needed. Verify native Linux modules, worker files, fonts, rewrites and private assets in a real build. Only a deny-all robots.txt is built as static output. Private assets stay behind Express.

## Owner password on the current deployment

The production function selects password access when OWNER_PASSWORD_HASH is set.
Use the SHA-256 hex digest of a cryptographically random 32-byte base64url password.
Keep the original outside the repository. Never substitute a human-chosen password.
The gate covers assets, APIs and pages. The minimal health probe remains available.
The secure cookie lasts 12 hours. Visit /_owner/logout to clear it on this browser.
Rotate the digest and redeploy to invalidate sessions on the new deployment.
Keep old deployment URLs protected. Without the digest the function requires Cloudflare Access.
