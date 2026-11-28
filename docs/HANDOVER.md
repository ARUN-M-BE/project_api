# Handover Documentation

## 1. Migration Summary

We have created **arun-api** — a unified Node.js + Express + TypeScript server combining:
1. **Good Music Platform** (`/music/api/*`)
   - Migrated authentication from Firebase to **Clerk** (`@clerk/backend` & `@clerk/express`) with HMAC session cookie issuance (`gm1.<payload>.<signature>`).
   - MongoDB Atlas Mongoose connection caching on `globalThis`.
   - Unified search across Local MongoDB &rarr; JioSaavn &rarr; iTunes &rarr; Audius.
   - ImageKit direct upload signature generation & cascading delete.
   - Tinybird playback tracking via non-blocking fire-and-forget background jobs.
2. **Arun Portfolio & 20-Module CMS** (`/arun/api/*`)
   - Neon PostgreSQL connection over HTTP via Drizzle ORM.
   - Complete zero-downtime fallback data engine (`X-Data-Source: fallback`).
   - Replaced NextAuth v5 with lightweight API-owned JWT authentication (`admin_users` table with bcrypt password hashing + HS256 tokens).
   - Presigned S3 PUT URL generation for direct browser media uploads.
   - Contact form with honeypot spam protection, DPDP Act 2023 consent capture, and Resend email dispatch.
   - Privacy-first page view analytics & live Monkeytype/GeoIP telemetry.
3. **Built-in Operations & Management Dashboard** (`/dashboard`)
   - Visual dashboard to list and monitor all services (MongoDB, Neon Postgres, Upstash, Resend, S3, ImageKit, Tinybird).
   - Interactive live API explorer to test GET & POST endpoints directly in the browser.
   - Real-time memory, uptime, region, and security diagnostics.

---

## 2. Client Environment Configurations

### Music Next Client (`music-next`)
In `.env.local` or environment settings:
```ini
NEXT_PUBLIC_API_URL=https://api.arun-m.in/music
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
```
*(For local testing: `NEXT_PUBLIC_API_URL=http://localhost:4000/music`)*

### Arun Next Client (`ARUN-2026`)
In `.env.local` or environment settings:
```ini
NEXT_PUBLIC_API_URL=https://api.arun-m.in/arun
```
*(For local testing: `NEXT_PUBLIC_API_URL=http://localhost:4000/arun`)*

---

## 3. Important Notes

1. **One-Time Re-login for Music Users:** Because authentication has been migrated to Clerk and the cookie domain has changed to `.arun-m.in`, users will sign in once with Clerk.
2. **Bulkhead Isolation:** An outage or unconfigured credential in one module (e.g. MongoDB) will **never** bring down the other module (e.g. Neon Postgres).
3. **Deployment Options:** Fully deployable on Vercel via `vercel.json` (`api/index.ts`) and on Render / Docker via `Dockerfile` and `render.yaml`.
