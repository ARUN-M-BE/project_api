# API.md — One Node + Express API (on Vercel) for "Good Music" and "ARUN-2026"

> **How to use:** create an empty repo `arun-api` next to the two existing repos. Open your AI coding agent inside it and paste this whole file as the prompt.
> **Run order:** 1) this file → 2) `music.md` inside the music repo → 3) `arun.md` inside the ARUN-2026 repo.
> Nothing is deleted from the old repos until Gate **G3** (see `music.md` / `arun.md`).

---

## 1. Mission

Build **one** Express + TypeScript API, deployed on **Vercel**, that exposes every server-side capability that currently lives inside:

- **music-next** (Next 16, MongoDB/Mongoose, Firebase auth + HMAC sessions, ImageKit, Upstash, Tinybird, Resend, Evolution API, JioSaavn/iTunes/Audius)
- **ARUN-2026** (Next 16, Neon Postgres/Drizzle, NextAuth v5, S3 media, Resend, Upstash, IPstack, Monkeytype, 20-module admin CMS)

The API must be **behavior-compatible**: same paths, methods, status codes, JSON shapes, validation messages. The two Next.js clients then switch over by changing only a URL in `.env`.

---

## 2. Hard rules (non-negotiable)

1. **Read both existing repos first.** The PRDs are summaries; the code is the source of truth. Ask me for the repo paths (default: `../music-next` and `../ARUN-2026`). Treat them as **read-only** from this project.
2. **Port, don't redesign.** Keep existing paths (after the module prefix), methods, status codes, error messages, response envelopes. Additive endpoints are allowed; changing existing ones is not.
3. **No plaintext secrets, ever.** Keep the `enc:v1:` AES-256-GCM envelope scheme: port the decrypt logic to Node `crypto`. Only the master key (`SECRETS_MASTER_KEY`) is stored raw, in Vercel env / a gitignored local `.env`.
4. **Module isolation (bulkhead).** `music` and `arun` modules lazy-init their own config and DB. A missing env var or DB outage in one must never crash the other. `/health` reports per module.
5. **Serverless-safe code only:**
   - `app.listen` only in `src/server.ts` (local); the Vercel entry just exports the app.
   - Cache DB connections on `globalThis` (Mongoose, Neon).
   - No local file writes except `/tmp`.
   - No un-awaited background work: use `waitUntil` from `@vercel/functions`, or await with a short timeout.
   - **No WebSockets / SSE / long-lived connections.** If the old code has any, stop and report to me.
6. **Never proxy audio bytes.** Return stream URLs, as the old code does.
7. **Strict TypeScript, zod validation on every input, no `any` in controllers.**
8. **Every phase ends at a gate** (typecheck + lint + tests green). Stop and report before starting the next phase.

---

## 3. Decisions already made

| Topic | Decision |
|---|---|
| Hosting | One Vercel project. Function region `sin1` (Neon is ap-southeast-1). Check the MongoDB Atlas region and tell me if a different region is better. |
| URL layout | `/music/api/*`, `/arun/api/*`, `/health`. Clients use base URL `https://api.arun-m.in/music` or `/arun` and keep calling `/api/...` exactly as before. |
| Domains | Prod `api.arun-m.in` · Dev `api-dev.arun-m.in` (assigned to the `dev` branch) · Local `http://localhost:4000`. Same registrable domain as the clients ⇒ cookies are same-site. |
| Cookies | `HttpOnly; Secure (prod); SameSite=Lax; Domain=.arun-m.in (prod only); Path=/music or /arun`. Distinct names per module. If an old cookie used the `__Host-` prefix, switch to `__Secure-` (`__Host-` forbids `Domain`). |
| Music session | Keep the **same HMAC-SHA256 token format and same `SESSION_SECRET`**, so existing tokens stay valid. Note: old cookies were host-only on the music domain, so users re-login **once**. Document this. |
| Arun admin auth | NextAuth v5 is **replaced** by API-owned auth: `POST /arun/api/auth/login` (bcryptjs against `admin_users`, rate-limited, lockout as before), `GET /arun/api/auth/me`, `POST /arun/api/auth/logout`. Session = HS256 JWT via `jose`, same lifetime as the old config. Writes `last_login_at` and an audit-log row. |
| CSRF | SameSite=Lax **plus**: every POST/PUT/PATCH/DELETE must carry an `Origin` in the allowlist **and** header `X-Requested-With: fetch`; otherwise 403. |
| CORS | Exact-origin allowlist from `ALLOWED_ORIGINS`, `credentials: true`, `Vary: Origin`, preflight cached 600s, never `*`. |
| Rate limiting | Upstash sliding window per IP + route group, in-memory fallback. **Same limits as the old code.** |
| Client IP | `app.set('trust proxy', 1)`; read `x-vercel-forwarded-for` / `x-forwarded-for`. Mutations come browser → API directly, so the IP is the real visitor IP (audit log, DPDP consent). |
| Body limits | Vercel caps request bodies at **4.5 MB**. `express.json({ limit: '4mb' })` → return 413 with a clear message. Music audio/images keep uploading **directly to ImageKit** with signed params. Arun media moves to a **presigned S3 PUT** flow (see §8). Bulk song import is chunked by the client (≤ 100 rows per request). |
| Fire-and-forget | Tinybird events, analytics, audit log, Resend/WhatsApp notifications run through `waitUntil`. |
| Timeouts | Function `maxDuration` 30s. Outbound fetch timeouts: music providers 8s, everything else 5s (`AbortSignal.timeout`). |
| Caching | Public GETs: `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` (music catalog: keep the old 30s behavior). Authenticated: `private, no-store`. |
| Fallback data | Port Arun `fallback-data.ts`. If Neon is unreachable, public GETs return fallback data with header `X-Data-Source: fallback` instead of a 500. |

---

## 4. Repository layout

```
arun-api/
├─ api/index.ts                  # Vercel entry: export default app (no listen)
├─ src/
│  ├─ app.ts                     # builds the Express app, mounts modules
│  ├─ server.ts                  # local dev only: app.listen(PORT)
│  ├─ config/
│  │  ├─ core-env.ts             # zod: NODE_ENV, ALLOWED_ORIGINS, SECRETS_MASTER_KEY…
│  │  ├─ secrets.ts              # enc:v1 AES-256-GCM decrypt (port of existing code)
│  │  ├─ music-env.ts            # lazy, validated on first use
│  │  └─ arun-env.ts             # lazy, validated on first use
│  ├─ middleware/                # requestId, logger, helmet, cors, originCheck,
│  │                             # rateLimit, errorHandler, notFound, bodyLimit
│  ├─ lib/                       # http helpers, cache, waitUntil wrapper, fetchWithTimeout
│  └─ modules/
│     ├─ music/
│     │  ├─ routes.ts  controllers/  services/  models/ (Mongoose)
│     │  ├─ providers/ (jiosaavn, itunes, audius, musicProviders.ts)
│     │  ├─ integrations/ (imagekit, tinybird, resend, evolution)
│     │  └─ auth/ (firebase verify, HMAC session, guest)
│     └─ arun/
│        ├─ routes.ts  controllers/  services/
│        ├─ db/ (schema.ts, client.ts, seed.ts, migrations/)   # moved from ARUN-2026
│        ├─ fallback-data.ts
│        ├─ integrations/ (resend, monkeytype, ipstack, s3)
│        └─ auth/ (login, jwt, bcrypt)
├─ tests/ (contract/, parity/, authz/)
├─ scripts/ (parity.ts, secrets-seal.ts, secrets-scan.ts, smoke.ts)
├─ docs/ (INVENTORY.md, HANDOVER.md, OPERATIONS.md)
├─ vercel.json   .env.example   package.json   tsconfig.json   eslint config
└─ .github/workflows/ci-cd.yml
```

**Stack:** Node 20+, Express 5, TypeScript strict, zod, helmet, cors, cookie-parser, pino, `jose`, `bcryptjs` (no native builds), `mongoose` 8, `drizzle-orm` + `@neondatabase/serverless`, `@upstash/redis` + `@upstash/ratelimit`, `@aws-sdk/client-s3` + presigner, `@vercel/functions`, vitest + supertest.

**Module system:** pick the TS/ESM/CJS setup that works with `@vercel/node` today. Verify with `vercel dev` **and** `vercel build` before Phase 2, and record the choice in `docs/OPERATIONS.md`. Check the current Vercel Express docs; if zero-config Express is supported you may use it, otherwise keep the `api/index.ts` + rewrite pattern below.

`vercel.json` baseline:

```json
{
  "regions": ["sin1"],
  "functions": { "api/index.ts": { "maxDuration": 30 } },
  "rewrites": [{ "source": "/(.*)", "destination": "/api" }]
}
```

---

## 5. Environment variables

**Rule:** keep the **same variable names** the old repos use. Derive the exact list by scanning `.env*`, `wrangler.jsonc`, and every `process.env.*` / `getCloudflareContext().env.*` usage, and replace Cloudflare bindings access with `process.env`. Produce `.env.example` (names only, no values).

| Group | Variables (expected; verify against code) |
|---|---|
| Core | `NODE_ENV`, `PORT` (local), `ALLOWED_ORIGINS` (comma list), `COOKIE_DOMAIN`, `SECRETS_MASTER_KEY`, `REVALIDATE_SECRET`, `ARUN_CLIENT_REVALIDATE_URL` |
| Music | `MONGODB_URI`, `SESSION_SECRET`, `ALLOW_GUEST_SESSIONS`, Firebase project/public config used by `/config/firebase`, `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`, `UPSTASH_REDIS_REST_URL/TOKEN`, `TINYBIRD_*`, `RESEND_API_KEY`, `EVOLUTION_API_*` |
| Arun | `DATABASE_URL` (Neon), `ADMIN_JWT_SECRET` (new; the NextAuth JWE secret is not reusable), S3 vars, `RESEND_*`, `IPSTACK_*`, `MONKEYTYPE_*`, seed-admin vars |

Allowlist per environment:

- **prod:** `https://music.arun-m.in`, `https://arun-m.in`
- **dev:** `https://dev.arun-m.in`, any `dev` music host, `http://localhost:3000`
- Never put `*.vercel.app` previews in prod.

---

## 6. Phases

### Phase 0 — Inventory (read-only) → Gate G0
Create `docs/INVENTORY.md` with, for **each** repo:
- every `app/api/**/route.ts`: path, methods, auth required, DB entities touched, external calls, rate-limit config, body size, whether it streams;
- every Server Action (`'use server'`, `lib/actions.ts`) with inputs/outputs and which UI calls it;
- every place server components or middleware talk to the DB or secrets directly;
- all env vars, cron/scheduled work, webhooks, `getCloudflareContext` usages;
- anything that **cannot** run on Vercel serverless (WebSockets, SSE, long jobs): list under "Blockers".

**Stop and show me `INVENTORY.md`.**

### Phase 1 — Foundation → Gate G1
App factory, env loaders, `enc:v1` decrypt (with a unit test using a known vector from the old repo's `secrets:test`), request-id + pino logging, helmet, CORS, origin/CSRF check, rate limiter, central error handler returning the **old error shape**, `/health` (per-module status), `vercel.json`, local server. Deploy the skeleton to Vercel on the `dev` branch → `https://api-dev.arun-m.in/health` must respond.

### Phase 2 — Music module → Gate G2a
Port in this order (each with contract tests): `config/firebase` → `health*` → `auth/session` (GET/POST) + `auth/guest` + `auth/imagekit` → `songs`, `albums`, `artists` reads → `music/search` (all providers, same fallback order, HTML-entity cleanup, 500×500 / 600×600 artwork rules) → `users`, `users/[id]/status`, `users/[id]/role`, `users/favorites` → `songs/[id]/play` (counter + Tinybird via `waitUntil`) → song/album/artist writes (cascading ImageKit deletes via `fileId`) → `songs/bulk` → `security/csp-report` → `integrations/health`.

### Phase 3 — Arun module → Gate G2b
Order: `health` → **public reads** (profile, projects, skills, experience, education, certifications, services, testimonials, social-links, navigation, sections, seo, legal, site settings) → **additive** `GET /arun/api/public/bootstrap` (settings + theme + navigation + sections in one call, to avoid request waterfalls from the client) → `contact` (honeypot, rate limit, Resend quota guard, DB log fallback, DPDP consent) → `consent` → analytics `page_views` ingestion (privacy-first hashing as before) → monkeytype (60s cache + static fallback) → geo/IPstack (1h cache + fallback) → auth login/me/logout → admin CRUD for all 20 modules (REST under `/arun/api/admin/<module>`, replacing Server Actions; every mutation writes `audit_log` with user, entity, IP) → legal versioning (`1.0`→`1.1` + revision notes) → media presign + register → API-management diagnostics → `POST` to `ARUN_CLIENT_REVALIDATE_URL` after content mutations (header `x-revalidate-secret`, fire-and-forget).

### Phase 4 — Parity & security verification → Gate G3a
- `scripts/parity.ts`: takes `LEGACY_BASE` (old Next app on a dev DB) and `NEW_BASE`, replays all GET endpoints and a scripted set of mutations against **dev databases only**, normalizes volatile fields (timestamps, generated ids, ordering) and diffs JSON + status + relevant headers. Output a report; target zero unexplained diffs.
- **AuthZ matrix test:** every admin/mutating route rejects anonymous (401), non-admin/pending users (403), bad Origin (403), missing `X-Requested-With` (403).
- CORS tests (allowed origin, disallowed origin, preflight), rate-limit tests, 413 body-limit test, DB-down test (public Arun GET returns fallback; music returns the old degraded response).
- Cold-start and p95 latency measurement from India and one other region; report numbers.

### Phase 5 — Production deploy and handover
Create the Vercel project, push env vars (prod and preview scopes separately), attach domains, deploy. Write `docs/HANDOVER.md` with: the exact `NEXT_PUBLIC_API_URL` values for both clients per environment, the one-time re-login note, and the rollback steps.

---

## 7. Music route map (from the PRD, verify against code)

| Method + path (under `/music`) | Notes |
|---|---|
| `GET /api/config/firebase` | runtime public Firebase config |
| `POST/GET /api/auth/session`, `POST /api/auth/guest` | Firebase ID token → HMAC session cookie; guest gated by `ALLOW_GUEST_SESSIONS` |
| `GET /api/auth/imagekit` | signed ImageKit upload params |
| `GET/POST /api/songs`, `POST /api/songs/bulk`, `GET/PUT/DELETE /api/songs/:id`, `POST /api/songs/:id/play` | admin-only writes; bulk ≤ 100 rows/request |
| `GET /api/music/search` | Local → JioSaavn → iTunes → Audius |
| `GET /api/albums`, `GET /api/artists` (+ writes) | |
| `GET /api/users`, `PATCH /api/users/:id/status`, `PATCH /api/users/:id/role`, `POST /api/users/favorites` | admin / self |
| `GET /api/health`, `GET /api/health/crud`, `GET /api/integrations/health`, `POST /api/security/csp-report` | CSP report must accept `application/csp-report` and `application/reports+json` |

## 8. Arun module notes

- Server Actions have no URL today. Give each a REST endpoint, keep the same input validation (zod) and return shape, and list the mapping `action → endpoint` in `INVENTORY.md`; the client prompt depends on it.
- **Media:** `POST /arun/api/admin/media/presign` → returns presigned S3 PUT URL + final public URL; the browser uploads directly to S3; `POST /arun/api/admin/media` stores metadata (alt text, copyright, license). The API never receives file bytes.
- **Schema/migrations/seed** (`schema.ts`, `db:push`, `db:seed`) **move into this repo**. The Arun client will no longer have Drizzle.
- Public GETs are anonymous and cacheable; admin GETs are `private, no-store`.

---

## 9. CI/CD (`.github/workflows/ci-cd.yml`)

1. **Validate:** secret scan, `secrets:test` (AES vector), `tsc --noEmit`, ESLint, vitest.
2. **Deploy preview/dev:** branch `dev` → `api-dev.arun-m.in`.
3. **Smoke:** `/health`, `/music/api/health`, `/arun/api/health`, `/music/api/health/crud` using a CI token.
4. **Prod:** branch `main` → `api.arun-m.in`, then post-deploy smoke; fail the pipeline and auto-`vercel rollback` if smoke fails.

---

## 10. Operations runbook (covers all three projects, write it to `docs/OPERATIONS.md`)

**Local (3 terminals)**
```
# API
cd arun-api   && npm run dev          # http://localhost:4000
# Music client
cd music-next && npm run dev          # http://localhost:3000  (.env: NEXT_PUBLIC_API_URL=http://localhost:4000/music)
# Arun client
cd ARUN-2026  && npm run dev -- -p 3001   # (.env: NEXT_PUBLIC_API_URL=http://localhost:4000/arun)
```
Add `localhost:3000` and `localhost:3001` to the local `ALLOWED_ORIGINS`.

**API scripts to provide:** `dev`, `build`, `typecheck`, `lint`, `test`, `test:parity`, `smoke`, `db:push`, `db:seed`, `secrets:seal`, `secrets:scan`, `secrets:test`.

**Deploy API**
```
vercel link
vercel env add <NAME> production   # repeat per scope: production / preview
vercel --prod                      # or push to main
vercel rollback                    # instant rollback of the API
```

**Client env per environment**

| Env | Music client | Arun client |
|---|---|---|
| local | `http://localhost:4000/music` | `http://localhost:4000/arun` |
| dev | `https://api-dev.arun-m.in/music` | `https://api-dev.arun-m.in/arun` |
| prod | `https://api.arun-m.in/music` | `https://api.arun-m.in/arun` |

`NEXT_PUBLIC_*` is inlined at **build time**: set it in the GitHub Actions build step **and** in `wrangler.jsonc` `vars` for server-side reads.

**Rollback matrix:** API bad → `vercel rollback`. Client wiring bad (before G3) → empty `NEXT_PUBLIC_API_URL`, rebuild, redeploy (legacy `/api` routes are still in the client). DB bad → restore from Neon branch / Atlas backup.

**Monitoring:** Vercel logs filtered by `requestId`; alerts on `/health` and `/music/api/integrations/health`; weekly check that Upstash/Resend/IPstack quotas have headroom; rotate secrets by re-sealing with `secrets:seal` and redeploying.

---

## 11. Definition of done

- [ ] `INVENTORY.md` has zero unported items and zero unresolved Blockers.
- [ ] Parity report: zero unexplained diffs on dev data.
- [ ] AuthZ matrix, CORS, rate-limit, body-limit and DB-down tests pass in CI.
- [ ] No plaintext secret in git history of this repo (scan passes).
- [ ] `HANDOVER.md` lists final URLs and the one-time re-login note.
- [ ] Dev and prod domains live; smoke tests green; rollback tested once.
