# IA Memory — Web Application

Source code of the IA Memory web application, the dashboard component of the
cross-interface persistent memory system described in the manuscript.

The app receives session summaries from an n8n workflow, stores them in Postgres,
and writes consolidated `MEMORY.md` / `CLAUDE.md` files into a GitHub-backed
Obsidian vault.

**Stack:** React Router v7 (framework mode) · Hono · Auth.js · Neon serverless
Postgres · Tailwind CSS · deployed on Vercel.

---

## Requirements

| Tool | Version | Notes |
|---|---|---|
| [Bun](https://bun.sh) | ≥ 1.3 | Used for install and build |
| Node.js | ≥ 20 | Required by the build target |
| Postgres | — | A [Neon](https://neon.tech) serverless database (any Postgres with a connection string works) |
| GitHub account | — | Hosts the Obsidian vault repository |

---

## 1. Install

```bash
bun install
```

## 2. Configure environment

```bash
cp .env.example .env
```

Then fill in your own values. See [`.env.example`](.env.example) for the full,
commented list. The required variables are:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `AUTH_SECRET` | Session signing key — generate with `openssl rand -hex 32` |
| `AUTH_URL` | Base URL of the app (`http://localhost:4000` in development) |
| `GITHUB_OWNER` / `GITHUB_REPO` | The vault repository that receives the memory files |
| `NEXT_PUBLIC_GITHUB_OWNER` / `NEXT_PUBLIC_GITHUB_REPO` | Same values, exposed to the browser UI |
| `GITHUB_TOKEN` | Fine-grained PAT scoped **only** to the vault repository, with *Contents: Read and write* |
| `RESEND_API_KEY` | Password-reset email delivery |

Only variables prefixed with `NEXT_PUBLIC_` reach the browser; everything else
stays server-side. This is why the vault owner and repo appear twice.

## 3. Create the database schema

```bash
node migrate.mjs   # creates all tables, indexes and triggers (idempotent)
node verify.mjs    # prints row counts per table to confirm
```

`migrate.mjs` reads `DATABASE_URL` from `.env` and applies the full schema. It
uses `CREATE TABLE IF NOT EXISTS`, so re-running it is safe.

## 4. Run locally

```bash
bun run dev        # http://localhost:4000
```

Other scripts:

```bash
bun run build      # production build
bun run start      # serve the production build
bun run typecheck  # react-router typegen && tsc --noEmit
```

---

## ⚠️ Before you can sign in

The sign-in and sign-up pages are hard-coded to a single allowed email address:

```js
// src/app/account/signin/page.jsx  and  src/app/account/signup/page.jsx
const ALLOWED_EMAIL = "..."; // ← replace with your own address
```

**Change this to your own address in both files, or you will not be able to
create an account.** This is a single-operator deployment gate from the original
research setup, enforced in the page components — treat it as a convenience
check, not a security boundary.

---

## Deploy to Vercel

The repository includes a ready `vercel.json`. Two details matter:

1. **Build command.** It is `bun run build && sh bundle-server.sh`, not just
   `bun run build`. The second step bundles the server into a single file and
   patches out a circular module-initialisation deadlock. Skipping it produces a
   deployment that builds successfully but hangs at runtime.
2. **Framework preset.** `vercel.json` sets `"framework": null` and rewrites all
   traffic to `/api/index`, which boots the Hono server. Do not let Vercel
   auto-detect a framework preset.

Set every variable from `.env.example` in **Project → Settings → Environment
Variables** before the first deploy. Note that changing an environment variable
does not affect an existing deployment — you must redeploy for it to take effect.

---

## Security notes

Read this section before exposing an instance to the internet.

### Configure the webhook shared secret first

Machine callers (the n8n workflow) authenticate to `/api/update-session` and
`/api/github-update` with an HMAC-SHA256 signature instead of a session cookie.
The shared secret is **not** an environment variable: it is stored in the
`app_settings` table and set through the app's **Settings** page.

Generate one with:

```bash
openssl rand -hex 32
```

Then set the identical value in the app's Settings page and in the n8n workflow
node that signs the request. Signed requests must send:

- header `x-signature` — hex HMAC-SHA256 of the **raw request body**
- a `timestamp` field **inside** the body, in ISO format

Signature verification is **fail-closed**: if no shared secret is configured,
every signed request is rejected. Configure it before pointing n8n at a new
deployment, or the workflow will silently stop writing.

### Authentication model

- Every business API route requires an authenticated session, enforced by
  `requireAuth()` in `src/app/api/utils/require-auth.js`. There is no
  middleware — each route declares its own guard, so a new route is
  unauthenticated until you add one.
- `/api/request-reset` and `/api/reset-password` are intentionally public.
- Signature comparison uses `crypto.timingSafeEqual`, and signed requests are
  rejected outside a 5-minute window to prevent replay.
- Errors return a correlation ID rather than internal details; the full stack
  trace stays in the server logs.

### Operational recommendations

- Use a **fine-grained** GitHub token scoped to the vault repository only. A
  classic token with `repo` scope grants this application access to every
  private repository on the account.
- The application connects to Postgres with a single connection string and full
  privileges; there is no row-level security layer.
- There is no rate limiting on any endpoint. Put the deployment behind a
  platform-level rate limiter or access control if it is publicly reachable.

---

## License

MIT — see [LICENSE](../LICENSE) at the repository root.
