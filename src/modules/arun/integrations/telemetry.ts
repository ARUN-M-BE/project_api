import { getArunEnv } from "../../../config/arun-env.js";
import { fetchWithTimeout } from "../../../lib/http.js";

interface CacheRecord<T> {
  data: T;
  expires: number;
}

let monkeytypeCache: CacheRecord<unknown> | null = null;
const geoCache = new Map<string, CacheRecord<unknown>>();

export async function getMonkeytypeStats(): Promise<unknown> {
  const now = Date.now();
  if (monkeytypeCache && now < monkeytypeCache.expires) {
    return monkeytypeCache.data;
  }

  const env = getArunEnv();
  if (!env.MONKEYTYPE_APE_KEY) {
    // Return static fallback telemetry
    return {
      wpm: 124,
      accuracy: 99.2,
      testsCompleted: 3540,
      timeTyping: "142h 20m",
      personalBest: { time60: 132, time15: 148 },
    };
  }

  try {
    const res = await fetchWithTimeout("https://api.monkeytype.com/users/stats", {
      headers: {
        Authorization: `ApeKey ${env.MONKEYTYPE_APE_KEY}`,
      },
      timeoutMs: 5000,
    });

    if (res.ok) {
      const json = (await res.json()) as { data?: unknown };
      monkeytypeCache = { data: json.data || json, expires: now + 60000 }; // 60s cache
      return monkeytypeCache.data;
    }
  } catch {
    // Return fallback
  }

  return {
    wpm: 120,
    accuracy: 99.0,
    testsCompleted: 3000,
    timeTyping: "120h",
    personalBest: { time60: 128 },
  };
}

export async function resolveGeoIp(ip: string): Promise<unknown> {
  const now = Date.now();
  const cached = geoCache.get(ip);
  if (cached && now < cached.expires) {
    return cached.data;
  }

  const env = getArunEnv();
  if (env.IPSTACK_API_KEY && ip && ip !== "127.0.0.1") {
    try {
      const res = await fetchWithTimeout(
        `http://api.ipstack.com/${ip}?access_key=${env.IPSTACK_API_KEY}`,
        { timeoutMs: 4000 }
      );
      if (res.ok) {
        const json = await res.json();
        geoCache.set(ip, { data: json, expires: now + 3600000 }); // 1h cache
        return json;
      }
    } catch {
      // Fallback below
    }
  }

  // Zero-cost public fallback: FreeIPAPI
  try {
    const res = await fetchWithTimeout(`https://freeipapi.com/api/json/${ip}`, { timeoutMs: 3000 });
    if (res.ok) {
      const json = await res.json();
      geoCache.set(ip, { data: json, expires: now + 3600000 });
      return json;
    }
  } catch {
    // Ignore
  }

  return {
    ip,
    country_name: "India",
    country_code: "IN",
    city: "Bangalore",
  };
}
