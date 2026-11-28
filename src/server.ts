import { createApp } from "./app.js";
import { getCoreEnv } from "./config/core-env.js";

const env = getCoreEnv();
const app = createApp();

function resolvePort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--port" && args[i + 1]) {
      const parsed = parseInt(args[i + 1], 10);
      if (!isNaN(parsed)) return parsed;
    }
    if (arg.startsWith("--port=")) {
      const parsed = parseInt(arg.split("=")[1], 10);
      if (!isNaN(parsed)) return parsed;
    }
    if (/^--\d+$/.test(arg)) {
      const parsed = parseInt(arg.slice(2), 10);
      if (!isNaN(parsed)) return parsed;
    }
  }
  return Number(process.env.PORT) || env.PORT || 4000;
}

const port = resolvePort();

app.listen(port, () => {
  console.log(`[Arun Platform API] Server running on http://localhost:${port}`);
  console.log(`[Dashboard] Available at http://localhost:${port}/dashboard`);
  console.log(`[Music API] Base URL at http://localhost:${port}/music/api`);
  console.log(`[Arun API] Base URL at http://localhost:${port}/arun/api`);
});
