/**
 * Deployment Smoke Test Suite
 * Usage: tsx scripts/smoke.ts [baseUrl]
 */

const BASE_URL = process.argv[2] || process.env.API_BASE_URL || "http://localhost:4000";

async function runSmokeTests() {
  console.log(`[Smoke] Testing API target: ${BASE_URL}\n`);
  let failures = 0;

  async function check(name: string, path: string, expectedStatus = 200) {
    const url = `${BASE_URL.replace(/\/$/, "")}${path}`;
    try {
      const res = await fetch(url, { headers: { "X-Requested-With": "fetch" } });
      if (res.status === expectedStatus) {
        console.log(`[PASS] ${name} (${res.status}) -> ${path}`);
      } else {
        console.error(`[FAIL] ${name}: Expected ${expectedStatus}, received ${res.status} -> ${path}`);
        failures++;
      }
    } catch (err) {
      console.error(`[ERROR] ${name}: Connection failed -> ${path}`, (err as Error).message);
      failures++;
    }
  }

  await check("Dashboard", "/dashboard");
  await check("Top-level Health", "/health");
  await check("Music Health", "/music/api/health");
  await check("Music Auth Config (Clerk)", "/music/api/config/auth");
  await check("Arun Health", "/arun/api/health");
  await check("Arun Public Bootstrap", "/arun/api/public/bootstrap");
  await check("Arun Public Projects", "/arun/api/public/projects");
  await check("Arun Public Skills", "/arun/api/public/skills");

  console.log("\n-------------------------------------------");
  if (failures === 0) {
    console.log("[OK] All smoke tests passed successfully!");
    process.exit(0);
  } else {
    console.error(`[FAIL] ${failures} smoke test(s) failed.`);
    process.exit(1);
  }
}

runSmokeTests();
