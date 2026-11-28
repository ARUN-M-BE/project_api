# Operations & Deployment Runbook

Unified Express API for **Good Music** & **ARUN-2026** Developer Platform.

---

## 1. Local Development (3 Terminals)

### Terminal 1: API Server (This Repo)
```bash
cd D:\project_api
npm install
npm run dev
# Running on http://localhost:4000
# Operations Dashboard: http://localhost:4000/dashboard
```

### Terminal 2: Music Next.js Client
```bash
cd D:\music
npm run dev
# Configure D:\music\.env.local:
# NEXT_PUBLIC_API_URL=http://localhost:4000/music
```

### Terminal 3: Arun Portfolio Client
```bash
cd D:\ARUN-2026
npm run dev -- -p 3001
# Configure D:\ARUN-2026\.env.local:
# NEXT_PUBLIC_API_URL=http://localhost:4000/arun
```

---

## 2. Deploying to Vercel (Serverless Function)

The server runs on Vercel Serverless Functions in region `sin1` (Singapore) to match Neon PostgreSQL's `ap-southeast-1` data center.

### Step 1: Link & Configure Vercel
```bash
vercel link
```

### Step 2: Push Environment Variables
```bash
# Add secrets to Vercel (Production and Preview scopes)
vercel env add SECRETS_MASTER_KEY production
vercel env add MONGODB_URI production
vercel env add DATABASE_URL production
vercel env add CLERK_SECRET_KEY production
vercel env add CLERK_PUBLISHABLE_KEY production
vercel env add ADMIN_JWT_SECRET production
```

### Step 3: Deploy
```bash
vercel --prod
```

### Rollback (Instant)
```bash
vercel rollback
```

---

## 3. Deploying to Render (Docker / Node Container)

A complete `render.yaml` and `Dockerfile` are included in the repository.

### Via Render Web Service:
1. Create a **New Web Service** connected to the repository.
2. Select **Docker** or **Node** environment.
3. Build Command: `npm install && npm run build`
4. Start Command: `npm start`
5. Set Environment Variables in Render Dashboard (or use `render.yaml`).
6. Port: `4000` (or `10000`).

---

## 4. Secrets Management & Rotation

### Generate a Master Key
```bash
npm run secrets:keygen
```

### Seal a Sensitive Credential (`enc:v1:...`)
```bash
npm run secrets:seal "your-sensitive-api-token"
```

### Test Cryptographic Integrity
```bash
npm run secrets:test
```

---

## 5. Operations & Health Telemetry

- **Operations Dashboard:** Accessible at `/dashboard`
- **Root Health:** `GET /health` (Reports bulkhead health status for both Music and Arun modules)
- **Music Health:** `GET /music/api/health`
- **Arun Health:** `GET /arun/api/health`
