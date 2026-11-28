# INVENTORY.md — Codebase Inventory for "Good Music" and "ARUN-2026"

Generated: 2026-11-28  
Source Repositories:
- `music-next`: `D:\music` (Next.js 16, MongoDB/Mongoose, Firebase Auth + HMAC, ImageKit, Upstash Redis, Tinybird, Resend, Evolution WhatsApp API, JioSaavn/iTunes/Audius)
- `ARUN-2026`: `D:\ARUN-2026` (Next.js 16, Neon PostgreSQL/Drizzle ORM, NextAuth v5/Admin auth, S3 Media, Resend, Upstash Redis, IPstack, Monkeytype, 20-module Admin CMS)

---

## 1. Executive Summary & Serverless Compatibility ("Blockers")

- **WebSockets / SSE:** None found in API routes or server actions. All endpoints follow a standard request-response model.
- **Background Tasks:** Tinybird play telemetry, analytics logging, Resend emails, and audit log writes use non-blocking fire-and-forget patterns (compatible with `@vercel/functions` `waitUntil`).
- **File System Access:** No persistent local disk writes. Media uploads go directly to ImageKit (music) or presigned S3 PUT (arun).
- **Blockers for Vercel Serverless / Node Container:** **ZERO BLOCKERS.** Both architectures map cleanly to Express 5 on Vercel Serverless Functions (`api/index.ts` in region `sin1`) and Docker / Render containers (`src/server.ts`).

---

## 2. Music Platform (`music-next`) Route Inventory

Base Path in Unified API: `/music/api/*`

| Route Path | Methods | Auth Required | DB Entities Touched | External Calls | Rate Limit | Max Body | Streaming |
|---|---|---|---|---|---|---|---|
| `/api/config/firebase` | GET | None (Public) | None | None | 60 req/min | N/A | No |
| `/api/auth/session` | GET, POST | Firebase ID Token (POST), HMAC Session (GET) | `User` (MongoDB) | Firebase Auth Verify | 30 req/min | < 10KB | No |
| `/api/auth/guest` | POST | None (`ALLOW_GUEST_SESSIONS=true`) | None (Stateless token) | None | 20 req/min | N/A | No |
| `/api/auth/imagekit` | GET | Admin / Authenticated User | None | ImageKit SDK (sign params) | 30 req/min | N/A | No |
| `/api/songs` | GET, POST | GET: Public, POST: Admin | `Song`, `Album`, `Artist` | None | GET: 120/min, POST: 30/min | 4MB | No |
| `/api/songs/bulk` | POST | Admin | `Song` (batch insert) | None | 10 req/min | 4MB (≤ 100 rows) | No |
| `/api/songs/[id]` | GET, PUT, DELETE | GET: Public, PUT/DEL: Admin | `Song` | ImageKit (file delete on DEL) | 60 req/min | 1MB | No |
| `/api/songs/[id]/play` | POST | Public / Optional User | `Song` (increment playsCount) | Tinybird Ingestion (waitUntil) | 120 req/min | < 5KB | No |
| `/api/music/search` | GET | Public | `Song`, `Album`, `Artist` (local) | JioSaavn, iTunes, Audius APIs | 60 req/min | N/A | No |
| `/api/music/trending` | GET | Public | `Song` | None | 60 req/min | N/A | No |
| `/api/music/playlists` | GET | Public / Member | `Song` | None | 60 req/min | N/A | No |
| `/api/music/album/[id]` | GET | Public | `Album`, `Song` | None | 60 req/min | N/A | No |
| `/api/music/artist/[id]` | GET | Public | `Artist`, `Song` | None | 60 req/min | N/A | No |
| `/api/albums` | GET, POST | GET: Public, POST: Admin | `Album` | None | 60 req/min | 1MB | No |
| `/api/albums/bulk` | POST | Admin | `Album` (batch insert) | None | 10 req/min | 4MB | No |
| `/api/albums/[id]` | GET, PUT, DELETE | GET: Public, PUT/DEL: Admin | `Album`, `Song` | ImageKit | 60 req/min | 1MB | No |
| `/api/artists` | GET, POST | GET: Public, POST: Admin | `Artist` | None | 60 req/min | 1MB | No |
| `/api/artists/bulk` | POST | Admin | `Artist` (batch insert) | None | 10 req/min | 4MB | No |
| `/api/artists/[id]` | GET, PUT, DELETE | GET: Public, PUT/DEL: Admin | `Artist`, `Song` | ImageKit | 60 req/min | 1MB | No |
| `/api/users` | GET | Superadmin / Admin | `User` | None | 30 req/min | N/A | No |
| `/api/users/[id]` | GET | Admin / Self | `User` | None | 30 req/min | N/A | No |
| `/api/users/[id]/status` | PATCH | Superadmin / Admin | `User` (approve/reject) | Resend (notification) | 30 req/min | < 10KB | No |
| `/api/users/[id]/role` | PATCH | Superadmin | `User` (role change) | None | 20 req/min | < 10KB | No |
| `/api/users/favorites` | POST | Member / Admin | `User` (toggle favorite) | None | 60 req/min | < 10KB | No |
| `/api/media/upload` | POST | Admin | None | ImageKit Direct / Buffer upload | 20 req/min | 4MB | No |
| `/api/media/delete/[fileId]` | DELETE | Admin | None | ImageKit Delete API | 30 req/min | N/A | No |
| `/api/health` | GET | Public | MongoDB ping | None | 60 req/min | N/A | No |
| `/api/health/crud` | GET | Admin | MongoDB test CRUD collection | None | 10 req/min | N/A | No |
| `/api/integrations/health` | GET | Admin | None | Resend, Upstash, Tinybird, Evolution | 15 req/min | N/A | No |
| `/api/integrations/typing` | GET | Public | None | Monkeytype API | 60 req/min | N/A | No |
| `/api/integrations/whatsapp/webhook` | POST | Webhook signature | None | Evolution API dispatch | 60 req/min | 100KB | No |
| `/api/security/csp-report` | POST | Public | `SecurityReport` | None | 120 req/min | 50KB | No |
| `/api/security/logs` | GET | Admin | `SecurityReport` | None | 30 req/min | N/A | No |
| `/api/navigation` | GET | Public | Static / DB | None | 60 req/min | N/A | No |
| `/api/projects` | GET | Public | Static / DB | None | 60 req/min | N/A | No |

---

## 3. Arun Developer Portfolio & CMS (`ARUN-2026`) Inventory

Base Path in Unified API: `/arun/api/*`

### 3.1 Existing App Router API Routes

| Route Path | Methods | Auth Required | DB Entities Touched | External Calls | Rate Limit | Max Body | Streaming |
|---|---|---|---|---|---|---|---|
| `/api/auth/[...nextauth]` | POST, GET | NextAuth v5 session | `admin_users` | None | 10 req/min | < 10KB | No |
| `/api/analytics/pageview` | POST | Public (Cookie consent aware) | `page_views` | GeoIP / IPstack | 120 req/min | < 10KB | No |
| `/api/contact` | POST | Public (Honeypot + DPDP consent) | `messages`, `audit_log` | Resend API | 10 req/min | < 20KB | No |
| `/api/health` | GET | Public | Neon Postgres ping | None | 60 req/min | N/A | No |
| `/api/integrations/ipstack` | GET | Public | In-memory cache | IPstack Geo API | 30 req/min | N/A | No |
| `/api/integrations/monkeytype` | GET | Public | In-memory cache | Monkeytype API | 60 req/min | N/A | No |
| `/api/integrations/resend` | GET | Admin | None | Resend API status | 15 req/min | N/A | No |
| `/api/integrations/upstash` | GET | Admin | None | Upstash Redis ping | 15 req/min | N/A | No |
| `/api/navigation` | GET | Public | `navigation_items` | Fallback data | 60 req/min | N/A | No |
| `/api/projects` | GET | Public | `projects` | Fallback data | 60 req/min | N/A | No |
| `/api/sections` | GET | Public | `website_sections` | Fallback data | 60 req/min | N/A | No |
| `/api/social-links` | GET | Public | `social_links` | Fallback data | 60 req/min | N/A | No |
| `/api/webhooks/resend` | POST | Resend Webhook Secret | `messages` | None | 30 req/min | 50KB | No |

### 3.2 Server Actions Mapping to REST API Endpoints

The 20-module Admin CMS in `ARUN-2026` originally called Server Actions in `lib/actions.ts`. These map directly to REST endpoints under `/arun/api/admin/<module>` and public endpoints:

| Domain / Module | Action in `lib/actions.ts` | Target REST Endpoint | Method | Auth |
|---|---|---|---|---|
| **Public Bootstrap** | Multiple queries | `/arun/api/public/bootstrap` | GET | Public |
| **Profile** | `getPublicProfile` | `/arun/api/public/profile` | GET | Public |
| **Profile** | `getProfile`, `updateProfile` | `/arun/api/admin/profile` | GET, PUT | Admin |
| **Projects** | `getPublicProjects` | `/arun/api/public/projects` | GET | Public |
| **Projects** | `getPublicProjectBySlug` | `/arun/api/public/projects/:slug` | GET | Public |
| **Projects** | `getProjects`, `createProject`, `updateProject`, `deleteProject` | `/arun/api/admin/projects` & `/:id` | GET, POST, PUT, DELETE | Admin |
| **Skills** | `getPublicSkills`, `getSkillCategories` | `/arun/api/public/skills` | GET | Public |
| **Skills** | `createSkillCategory`, `updateSkillCategory`, `deleteSkillCategory` | `/arun/api/admin/skills/categories` & `/:id` | POST, PUT, DELETE | Admin |
| **Skills** | `createSkill`, `updateSkill`, `deleteSkill` | `/arun/api/admin/skills` & `/:id` | POST, PUT, DELETE | Admin |
| **Experience** | `getPublicExperience`, `getExperiences`, `createExperience`, `updateExperience`, `deleteExperience` | `/arun/api/admin/experience` & `/:id` | GET, POST, PUT, DELETE | Admin |
| **Education** | `getPublicEducation`, `getEducations`, `createEducation`, `updateEducation`, `deleteEducation` | `/arun/api/admin/education` & `/:id` | GET, POST, PUT, DELETE | Admin |
| **Certifications** | `getPublicCertifications`, `getCertifications`, `createCertification`, `updateCertification`, `deleteCertification` | `/arun/api/admin/certifications` & `/:id` | GET, POST, PUT, DELETE | Admin |
| **Services** | `getPublicServices`, `getServices`, `createService`, `updateService`, `deleteService` | `/arun/api/admin/services` & `/:id` | GET, POST, PUT, DELETE | Admin |
| **Testimonials** | `getPublicTestimonials`, `getTestimonials`, `createTestimonial`, `updateTestimonial`, `deleteTestimonial` | `/arun/api/admin/testimonials` & `/:id` | GET, POST, PUT, DELETE | Admin |
| **Messages** | `submitContactForm` | `/arun/api/contact` | POST | Public |
| **Messages** | `getMessages`, `updateMessageStatus`, `deleteMessage` | `/arun/api/admin/messages` & `/:id` | GET, PATCH, DELETE | Admin |
| **Settings** | `getSiteSettings`, `updateSiteSettings` | `/arun/api/admin/settings` | GET, PUT | Admin |
| **Legal** | `getLegalDocumentBySlug` | `/arun/api/public/legal/:slug` | GET | Public |
| **Legal** | `getLegalDocuments`, `createLegalDocument`, `updateLegalDocument` | `/arun/api/admin/legal` & `/:id` | GET, POST, PUT | Admin |
| **Media** | `getMediaAssets`, `createMediaAsset`, `deleteMediaAsset` | `/arun/api/admin/media` & `/:id` | GET, POST, DELETE | Admin |
| **Media Presign** | New S3 presigner | `/arun/api/admin/media/presign` | POST | Admin |
| **Audit Log** | `getAuditLogs` | `/arun/api/admin/audit-log` | GET | Admin |
| **Navigation** | `getNavigationItems`, `updateNavigationItem`, `reorderNavigationItems` | `/arun/api/admin/navigation` & `/:id` | GET, PUT, POST | Admin |
| **Sections** | `getWebsiteSections`, `updateWebsiteSection` | `/arun/api/admin/sections` & `/:id` | GET, PUT | Admin |
| **Appearance** | `getAppearanceSettings`, `updateAppearanceSettings` | `/arun/api/admin/appearance` | GET, PUT | Admin |
| **SEO** | `getSeoMetadata`, `updateSeoMetadata` | `/arun/api/admin/seo` | GET, PUT | Admin |

---

## 4. Environment Variables Inventory

### 4.1 Core API Server
- `NODE_ENV` (production / development)
- `PORT` (default: 4000)
- `ALLOWED_ORIGINS` (comma-separated origins: `https://music.arun-m.in,https://arun-m.in,http://localhost:3000,http://localhost:3001`)
- `COOKIE_DOMAIN` (default: `.arun-m.in` in production, empty in dev)
- `SECRETS_MASTER_KEY` (AES-256-GCM 32-byte master key)
- `SECRETS_MASTER_KEY_PREVIOUS` (optional key rotation)
- `SECRETS_STRICT` (boolean, enforce encrypted secrets)
- `REVALIDATE_SECRET` (shared secret for triggering Next.js cache revalidation)
- `ARUN_CLIENT_REVALIDATE_URL` (URL of Arun client revalidation webhook)

### 4.2 Music Module
- `MONGODB_URI` (MongoDB Atlas connection string)
- `AUTH_SECRET` / `SESSION_SECRET` (HMAC-SHA256 session cookie signing)
- `SESSION_VERSION` (default: 1)
- `SESSION_TTL_SECONDS` (default: 604800 = 7 days)
- `ALLOW_GUEST_SESSIONS` (boolean, default: true)
- `ADMIN_EMAILS` / `ADMIN_EMAIL` (comma-separated admin email list)
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
- `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- `TINYBIRD_TOKEN`, `TINYBIRD_API_URL`
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE_NAME`

### 4.3 Arun Module
- `DATABASE_URL` (Neon PostgreSQL pooled connection URL)
- `DATABASE_URL_UNPOOLED` (Neon direct connection for migrations)
- `ADMIN_JWT_SECRET` (HS256 secret for admin JWT tokens)
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` (Initial admin seed credentials)
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_S3_BUCKET`
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_WEBHOOK_SECRET`
- `MONKEYTYPE_APE_KEY`
- `IPSTACK_API_KEY`
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

---

## 5. Gate G0 Sign-off

- [x] Read and cross-verified all routes, server actions, and models in `music-next` and `ARUN-2026`.
- [x] Zero blockers detected (no persistent WebSockets, SSE, or un-awaited tasks).
- [x] Clear mapping of every Server Action to a standard REST endpoint.
- [x] AES-256-GCM envelope encryption decrypt compatibility confirmed.
- [x] Ready to proceed to Phase 1 (Foundation).
