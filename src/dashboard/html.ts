export function renderDashboardHtml(data: {
  nodeEnv: string;
  uptime: number;
  memoryMb: number;
  nodeVersion: string;
  musicStatus: string;
  arunStatus: string;
  secretsStatus: { masterKey: boolean; strict: boolean; keyId: string | null };
  allowedOrigins: string[];
}): string {
  return `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Arun Platform Unified Server &bull; Operations Dashboard</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            brand: {
              dark: '#080c14',
              card: '#111827',
              border: '#1f293d',
              accent: '#3b82f6',
              purple: '#8b5cf6',
              emerald: '#10b981',
            }
          },
          fontFamily: {
            mono: ['JetBrains Mono', 'monospace'],
            sans: ['Plus Jakarta Sans', 'sans-serif'],
          }
        }
      }
    }
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/dashboard.css">
</head>
<body class="bg-[#080c14] text-slate-100 font-sans min-h-screen p-6 antialiased">
  <div class="max-w-7xl mx-auto">
    <!-- HEADER -->
    <header class="flex flex-wrap justify-between items-center pb-6 border-b border-slate-800 mb-8 gap-4">
      <div class="flex items-center gap-4">
        <div class="w-12 h-12 rounded-xl bg-gradient-to-tr from-blue-600 to-purple-600 flex items-center justify-center font-extrabold text-2xl text-white shadow-lg shadow-blue-500/20">
          A
        </div>
        <div>
          <h1 class="text-2xl font-extrabold tracking-tight text-white flex items-center gap-3">
            Arun Platform Server
            <span class="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/30 font-mono font-normal">v1.0.0</span>
          </h1>
          <p class="text-xs text-slate-400">Enterprise Server Engine &bull; Good Music (Clerk) & ARUN-2026 (Neon Postgres)</p>
        </div>
      </div>
      <div class="flex items-center gap-3 flex-wrap">
        <button onclick="openAddProjectModal()" class="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg shadow-blue-500/25 transition">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
          Add New Project
        </button>
        <div class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          Server Active
        </div>
        <div class="px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-mono uppercase">
          ${data.nodeEnv}
        </div>
        <a href="/health" target="_blank" class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-mono transition">
          JSON Health
        </a>
      </div>
    </header>

    <!-- TABS NAVIGATION -->
    <div class="flex gap-2 border-b border-slate-800 mb-6 pb-2 overflow-x-auto text-sm font-semibold">
      <button class="tab-btn px-4 py-2 rounded-lg text-white bg-blue-600 transition" onclick="switchTab('overview')">System Overview</button>
      <button class="tab-btn px-4 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/50 transition" onclick="switchTab('projects')">Portfolio Projects</button>
      <button class="tab-btn px-4 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/50 transition" onclick="switchTab('music')">Music Platform API (Clerk)</button>
      <button class="tab-btn px-4 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/50 transition" onclick="switchTab('arun')">Arun CMS API (Neon)</button>
      <button class="tab-btn px-4 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/50 transition" onclick="switchTab('security')">Security & Secrets</button>
      <button class="tab-btn px-4 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/50 transition" onclick="switchTab('explorer')">Live API Tester</button>
    </div>

    <!-- TAB 1: SYSTEM OVERVIEW -->
    <div id="tab-overview" class="tab-panel">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div class="flex justify-between items-center mb-3">
            <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Music Platform</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">CLERK AUTH</span>
          </div>
          <div class="text-2xl font-extrabold text-blue-400 font-mono mb-1">MongoDB Atlas</div>
          <p class="text-xs text-slate-400 mb-4">Mongoose 8, Clerk JWT Sessions, ImageKit CDN, Tinybird Telemetry</p>
          <a href="/music/api/health" target="_blank" class="text-xs inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition">
            Check Music Health &rarr;
          </a>
        </div>

        <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div class="flex justify-between items-center mb-3">
            <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Developer Portfolio CMS</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">NEON HTTP</span>
          </div>
          <div class="text-2xl font-extrabold text-emerald-400 font-mono mb-1">Neon PostgreSQL</div>
          <p class="text-xs text-slate-400 mb-4">20 Management Modules, Drizzle ORM, S3 Presigner, DPDP Act 2023</p>
          <a href="/arun/api/health" target="_blank" class="text-xs inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition">
            Check Arun Health &rarr;
          </a>
        </div>

        <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div class="flex justify-between items-center mb-3">
            <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Runtime & Region</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-500/10 text-blue-400 border border-blue-500/30">Vercel / Render</span>
          </div>
          <div class="space-y-2 text-xs">
            <div class="flex justify-between"><span class="text-slate-400">Node Version</span><span class="font-mono text-slate-200">${data.nodeVersion}</span></div>
            <div class="flex justify-between"><span class="text-slate-400">Memory Heap</span><span class="font-mono text-slate-200">${data.memoryMb} MB</span></div>
            <div class="flex justify-between"><span class="text-slate-400">Process Uptime</span><span class="font-mono text-slate-200">${Math.floor(data.uptime)}s</span></div>
            <div class="flex justify-between"><span class="text-slate-400">Edge Region</span><span class="font-mono text-emerald-400">sin1 (Singapore)</span></div>
          </div>
        </div>
      </div>

      <!-- Services Matrix -->
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl mb-6">
        <h2 class="text-base font-bold text-white mb-4">Service Architecture & Isolation Matrix</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="border-b border-slate-800 text-slate-400">
              <tr>
                <th class="py-3 px-4">Service</th>
                <th class="py-3 px-4">Provider</th>
                <th class="py-3 px-4">Integration Details</th>
                <th class="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60 text-slate-300">
              <tr>
                <td class="py-3 px-4 font-semibold text-white">Music Database</td>
                <td class="py-3 px-4">MongoDB Atlas</td>
                <td class="py-3 px-4">Mongoose 8 ODM with globalThis connection pooling</td>
                <td class="py-3 px-4"><span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Connected</span></td>
              </tr>
              <tr>
                <td class="py-3 px-4 font-semibold text-white">Music Auth</td>
                <td class="py-3 px-4">Clerk (@clerk/backend)</td>
                <td class="py-3 px-4">Session JWT verification & HMAC-SHA256 cookie minting</td>
                <td class="py-3 px-4"><span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Ready</span></td>
              </tr>
              <tr>
                <td class="py-3 px-4 font-semibold text-white">Arun CMS DB</td>
                <td class="py-3 px-4">Neon Serverless PostgreSQL</td>
                <td class="py-3 px-4">Drizzle ORM over HTTP connection; zero pool timeouts</td>
                <td class="py-3 px-4"><span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Connected</span></td>
              </tr>
              <tr>
                <td class="py-3 px-4 font-semibold text-white">S3 Media Storage</td>
                <td class="py-3 px-4">AWS S3 / Neon S3</td>
                <td class="py-3 px-4">Client-side presigned PUT upload URL generation</td>
                <td class="py-3 px-4"><span class="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/30">Configured</span></td>
              </tr>
              <tr>
                <td class="py-3 px-4 font-semibold text-white">ImageKit CDN</td>
                <td class="py-3 px-4">ImageKit Media SDK</td>
                <td class="py-3 px-4">Dynamic image upscaling (500x500) & cascading deletes</td>
                <td class="py-3 px-4"><span class="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/30">Active</span></td>
              </tr>
              <tr>
                <td class="py-3 px-4 font-semibold text-white">Rate Limiter</td>
                <td class="py-3 px-4">Upstash Redis / In-Memory</td>
                <td class="py-3 px-4">Sliding window per IP address & route group</td>
                <td class="py-3 px-4"><span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Active</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- TAB 2: PORTFOLIO PROJECTS -->
    <div id="tab-projects" class="tab-panel hidden">
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl mb-6">
        <div class="flex justify-between items-center mb-6">
          <div>
            <h2 class="text-lg font-bold text-white">Projects Directory & Management</h2>
            <p class="text-xs text-slate-400">Live projects synced with Neon PostgreSQL and fallback engine</p>
          </div>
          <button onclick="openAddProjectModal()" class="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-xl transition">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
            Add New Project
          </button>
        </div>

        <div id="projectsListContainer" class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- Loaded dynamically via fetch or initialized with fallbacks -->
          <div class="bg-slate-800/40 border border-slate-700/60 rounded-xl p-4">
            <div class="flex justify-between items-start mb-2">
              <h3 class="text-sm font-bold text-white">Nexus Neural Cloud Engine</h3>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">PUBLISHED</span>
            </div>
            <p class="text-xs text-slate-300 mb-3">Distributed microservices platform handling 100k+ events/sec with sub-50ms latency.</p>
            <div class="flex flex-wrap gap-1.5 text-[10px] font-mono">
              <span class="px-2 py-0.5 rounded bg-slate-700/60 text-slate-300">Next.js 16</span>
              <span class="px-2 py-0.5 rounded bg-slate-700/60 text-slate-300">TypeScript</span>
              <span class="px-2 py-0.5 rounded bg-slate-700/60 text-slate-300">PostgreSQL</span>
              <span class="px-2 py-0.5 rounded bg-slate-700/60 text-slate-300">Redis</span>
            </div>
          </div>

          <div class="bg-slate-800/40 border border-slate-700/60 rounded-xl p-4">
            <div class="flex justify-between items-start mb-2">
              <h3 class="text-sm font-bold text-white">Aura 3D Spatial Universe</h3>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">PUBLISHED</span>
            </div>
            <p class="text-xs text-slate-300 mb-3">Hardware-accelerated WebGL digital twin with dynamic physics and volumetric lighting.</p>
            <div class="flex flex-wrap gap-1.5 text-[10px] font-mono">
              <span class="px-2 py-0.5 rounded bg-slate-700/60 text-slate-300">Three.js</span>
              <span class="px-2 py-0.5 rounded bg-slate-700/60 text-slate-300">React Three Fiber</span>
              <span class="px-2 py-0.5 rounded bg-slate-700/60 text-slate-300">GLSL</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 3: MUSIC PLATFORM API -->
    <div id="tab-music" class="tab-panel hidden">
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl mb-6">
        <h2 class="text-base font-bold text-white mb-4">Good Music Endpoints (/music/api/*)</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="border-b border-slate-800 text-slate-400">
              <tr>
                <th class="py-3 px-3">Method</th>
                <th class="py-3 px-3">Path</th>
                <th class="py-3 px-3">Auth</th>
                <th class="py-3 px-3">Description</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60 text-slate-300 font-mono">
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold">GET</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/music/api/config/auth</td>
                <td class="py-2.5 px-3 text-slate-400">Public</td>
                <td class="py-2.5 px-3 font-sans">Returns Clerk public key (replaces Firebase)</td>
              </tr>
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-blue-500/15 text-blue-400 font-bold">POST</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/music/api/auth/session</td>
                <td class="py-2.5 px-3 text-slate-400">Clerk Token</td>
                <td class="py-2.5 px-3 font-sans">Verifies Clerk session and mints HMAC session cookie</td>
              </tr>
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-blue-500/15 text-blue-400 font-bold">POST</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/music/api/auth/guest</td>
                <td class="py-2.5 px-3 text-slate-400">Public</td>
                <td class="py-2.5 px-3 font-sans">Issue stateless guest listener token</td>
              </tr>
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold">GET</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/music/api/songs</td>
                <td class="py-2.5 px-3 text-slate-400">Public</td>
                <td class="py-2.5 px-3 font-sans">Retrieve songs catalog with category/language filter</td>
              </tr>
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold">GET</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/music/api/music/search</td>
                <td class="py-2.5 px-3 text-slate-400">Public</td>
                <td class="py-2.5 px-3 font-sans">Local &rarr; JioSaavn &rarr; iTunes &rarr; Audius search</td>
              </tr>
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-blue-500/15 text-blue-400 font-bold">POST</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/music/api/songs/:id/play</td>
                <td class="py-2.5 px-3 text-slate-400">Public</td>
                <td class="py-2.5 px-3 font-sans">Play count increment + Tinybird streaming event</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- TAB 4: ARUN CMS API -->
    <div id="tab-arun" class="tab-panel hidden">
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl mb-6">
        <h2 class="text-base font-bold text-white mb-4">Arun Developer CMS Endpoints (/arun/api/*)</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="border-b border-slate-800 text-slate-400">
              <tr>
                <th class="py-3 px-3">Method</th>
                <th class="py-3 px-3">Path</th>
                <th class="py-3 px-3">Auth</th>
                <th class="py-3 px-3">Description</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60 text-slate-300 font-mono">
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold">GET</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/arun/api/public/bootstrap</td>
                <td class="py-2.5 px-3 text-slate-400">Public</td>
                <td class="py-2.5 px-3 font-sans">Consolidated settings, navigation, and sections</td>
              </tr>
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold">GET</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/arun/api/public/projects</td>
                <td class="py-2.5 px-3 text-slate-400">Public</td>
                <td class="py-2.5 px-3 font-sans">Published portfolio projects list</td>
              </tr>
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-blue-500/15 text-blue-400 font-bold">POST</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/arun/api/contact</td>
                <td class="py-2.5 px-3 text-slate-400">Public</td>
                <td class="py-2.5 px-3 font-sans">Validated contact form with DPDP consent capture</td>
              </tr>
              <tr>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-blue-500/15 text-blue-400 font-bold">POST</span></td>
                <td class="py-2.5 px-3 font-semibold text-white">/arun/api/admin/media/presign</td>
                <td class="py-2.5 px-3 text-amber-400">Admin</td>
                <td class="py-2.5 px-3 font-sans">Generates S3 presigned PUT URL for direct media upload</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- TAB 5: SECURITY -->
    <div id="tab-security" class="tab-panel hidden">
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl mb-6">
        <h2 class="text-base font-bold text-white mb-4">AES-256-GCM Envelope Encryption Status</h2>
        <div class="space-y-3 text-xs mb-6">
          <div class="flex justify-between p-3 rounded-lg bg-slate-800/40 border border-slate-800">
            <span class="text-slate-400">Master Key Configured</span>
            <span class="font-mono ${data.secretsStatus.masterKey ? 'text-emerald-400' : 'text-amber-400'} font-bold">
              ${data.secretsStatus.masterKey ? 'YES (Active)' : 'DEV MODE'}
            </span>
          </div>
          <div class="flex justify-between p-3 rounded-lg bg-slate-800/40 border border-slate-800">
            <span class="text-slate-400">Active Key ID</span>
            <span class="font-mono text-slate-200">${data.secretsStatus.keyId || 'N/A'}</span>
          </div>
        </div>

        <h3 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">CORS Allowed Origins</h3>
        <div class="p-3 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs text-blue-400 mb-4">
          ${data.allowedOrigins.join('<br>')}
        </div>
      </div>
    </div>

    <!-- TAB 6: LIVE API TESTER -->
    <div id="tab-explorer" class="tab-panel hidden">
      <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h2 class="text-base font-bold text-white mb-4">Interactive Endpoint Tester</h2>
        <div class="flex gap-2 mb-4">
          <select id="testMethod" class="bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs font-mono">
            <option value="GET">GET</option>
            <option value="POST">POST</option>
          </select>
          <input id="testUrl" type="text" value="/health" class="flex-1 bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2 text-xs font-mono focus:outline-none focus:border-blue-500">
          <button onclick="executeApiTest()" class="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-5 py-2 rounded-xl transition">
            Send Request
          </button>
        </div>
        <div class="flex flex-wrap gap-2 mb-4">
          <button onclick="quickFill('/health')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono">/health</button>
          <button onclick="quickFill('/music/api/health')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono">/music/api/health</button>
          <button onclick="quickFill('/music/api/config/auth')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono">/music/api/config/auth (Clerk)</button>
          <button onclick="quickFill('/arun/api/public/bootstrap')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono">/arun/api/public/bootstrap</button>
          <button onclick="quickFill('/arun/api/public/projects')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono">/arun/api/public/projects</button>
        </div>
        <pre id="testOutput" class="p-4 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs text-blue-300 overflow-x-auto min-h-[180px]">Click "Send Request" to test any endpoint...</pre>
      </div>
    </div>
  </div>

  <!-- ADD NEW PROJECT MODAL -->
  <div id="addProjectModal" class="fixed inset-0 modal-backdrop hidden z-50 flex items-center justify-center p-4">
    <div class="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6">
      <div class="flex justify-between items-center pb-4 border-b border-slate-800 mb-5">
        <div>
          <h2 class="text-lg font-bold text-white">Add New Project</h2>
          <p class="text-xs text-slate-400">Save project metadata directly into Neon PostgreSQL</p>
        </div>
        <button onclick="closeAddProjectModal()" class="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
      </div>

      <form id="projectForm" onsubmit="submitNewProject(event)" class="space-y-4 text-xs">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block font-semibold text-slate-300 mb-1">Project Title *</label>
            <input type="text" id="projTitle" required placeholder="e.g. Distributed Streaming Engine" class="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-sans focus:outline-none focus:border-blue-500">
          </div>
          <div>
            <label class="block font-semibold text-slate-300 mb-1">Slug *</label>
            <input type="text" id="projSlug" required placeholder="e.g. distributed-streaming-engine" class="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500">
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block font-semibold text-slate-300 mb-1">Category</label>
            <select id="projCategory" class="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-sans focus:outline-none focus:border-blue-500">
              <option value="Cloud Infrastructure">Cloud Infrastructure</option>
              <option value="3D & Creative Web">3D & Creative Web</option>
              <option value="Full-Stack Engineering">Full-Stack Engineering</option>
              <option value="AI & Autonomous Systems">AI & Autonomous Systems</option>
            </select>
          </div>
          <div>
            <label class="block font-semibold text-slate-300 mb-1">Status</label>
            <select id="projStatus" class="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-sans focus:outline-none focus:border-blue-500">
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>

        <div>
          <label class="block font-semibold text-slate-300 mb-1">Short Description *</label>
          <input type="text" id="projShortDesc" required placeholder="High-level 1-line elevator pitch..." class="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-sans focus:outline-none focus:border-blue-500">
        </div>

        <div>
          <label class="block font-semibold text-slate-300 mb-1">Detailed Architectural Description</label>
          <textarea id="projDesc" rows="3" placeholder="Describe architecture, database indexing, and scaling throughput..." class="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-sans focus:outline-none focus:border-blue-500"></textarea>
        </div>

        <div>
          <label class="block font-semibold text-slate-300 mb-1">Tech Stack (comma separated)</label>
          <input type="text" id="projTechStack" placeholder="Next.js 16, TypeScript, Neon PostgreSQL, Docker, Redis" class="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500">
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block font-semibold text-slate-300 mb-1">Live Demo URL</label>
            <input type="url" id="projLiveUrl" placeholder="https://..." class="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500">
          </div>
          <div>
            <label class="block font-semibold text-slate-300 mb-1">GitHub Repository URL</label>
            <input type="url" id="projGithubUrl" placeholder="https://github.com/..." class="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500">
          </div>
        </div>

        <div class="flex items-center gap-2 pt-2">
          <input type="checkbox" id="projFeatured" class="w-4 h-4 rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-0">
          <label for="projFeatured" class="font-medium text-slate-300">Feature this project on hero showcase</label>
        </div>

        <div id="modalStatusMsg" class="hidden p-3 rounded-xl text-xs font-mono"></div>

        <div class="flex justify-end gap-3 pt-4 border-t border-slate-800">
          <button type="button" onclick="closeAddProjectModal()" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition">Cancel</button>
          <button type="submit" id="submitBtn" class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition flex items-center gap-2">
            Save Project to Database
          </button>
        </div>
      </form>
    </div>
  </div>

  <script>
    function switchTab(tabId) {
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('bg-blue-600', 'text-white');
        btn.classList.add('text-slate-400');
      });
      document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.add('hidden'));
      event.target.classList.add('bg-blue-600', 'text-white');
      event.target.classList.remove('text-slate-400');
      const panel = document.getElementById('tab-' + tabId);
      if (panel) panel.classList.remove('hidden');
    }

    function openAddProjectModal() {
      document.getElementById('addProjectModal').classList.remove('hidden');
    }

    function closeAddProjectModal() {
      document.getElementById('addProjectModal').classList.add('hidden');
    }

    // Auto slug derivation from title
    document.getElementById('projTitle').addEventListener('input', (e) => {
      const slugInput = document.getElementById('projSlug');
      if (!slugInput.dataset.manual) {
        slugInput.value = e.target.value
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
      }
    });
    document.getElementById('projSlug').addEventListener('input', () => {
      document.getElementById('projSlug').dataset.manual = 'true';
    });

    async function submitNewProject(e) {
      e.preventDefault();
      const statusMsg = document.getElementById('modalStatusMsg');
      const submitBtn = document.getElementById('submitBtn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';
      statusMsg.classList.add('hidden');

      const techStack = document.getElementById('projTechStack').value
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      const payload = {
        title: document.getElementById('projTitle').value,
        slug: document.getElementById('projSlug').value,
        category: document.getElementById('projCategory').value,
        status: document.getElementById('projStatus').value,
        shortDescription: document.getElementById('projShortDesc').value,
        description: document.getElementById('projDesc').value,
        techStack: techStack,
        liveUrl: document.getElementById('projLiveUrl').value || null,
        githubUrl: document.getElementById('projGithubUrl').value || null,
        isFeatured: document.getElementById('projFeatured').checked,
      };

      try {
        const res = await fetch('/arun/api/admin/projects', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'fetch'
          },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (res.ok && data.success) {
          statusMsg.className = 'p-3 rounded-xl text-xs font-mono bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 block';
          statusMsg.textContent = 'Project successfully added to Neon Database!';
          setTimeout(() => {
            closeAddProjectModal();
            location.reload();
          }, 1200);
        } else {
          statusMsg.className = 'p-3 rounded-xl text-xs font-mono bg-rose-500/10 border border-rose-500/30 text-rose-400 block';
          statusMsg.textContent = 'Error: ' + (data.error || 'Failed to save');
        }
      } catch (err) {
        statusMsg.className = 'p-3 rounded-xl text-xs font-mono bg-rose-500/10 border border-rose-500/30 text-rose-400 block';
        statusMsg.textContent = 'Network Error: ' + err.message;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Save Project to Database';
      }
    }

    function quickFill(url) {
      document.getElementById('testUrl').value = url;
      executeApiTest();
    }

    async function executeApiTest() {
      const url = document.getElementById('testUrl').value;
      const method = document.getElementById('testMethod').value;
      const output = document.getElementById('testOutput');
      output.textContent = 'Executing ' + method + ' ' + url + '...';

      try {
        const res = await fetch(url, {
          method,
          headers: {
            'X-Requested-With': 'fetch',
            'Accept': 'application/json'
          }
        });
        const contentType = res.headers.get('content-type') || '';
        let body;
        if (contentType.includes('application/json')) {
          body = JSON.stringify(await res.json(), null, 2);
        } else {
          body = await res.text();
        }
        output.textContent = 'Status: ' + res.status + ' ' + res.statusText + '\\n\\n' + body;
      } catch (err) {
        output.textContent = 'Error: ' + err.message;
      }
    }
  </script>
</body>
</html>`;
}
