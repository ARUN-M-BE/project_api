import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema.js";
import { getArunEnv } from "../../../config/arun-env.js";

let cachedDb: ReturnType<typeof drizzle> | null = null;
let lastConnectionString = "";

export function getArunDb() {
  const env = getArunEnv();
  const connectionString = env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured for Arun module.");
  }

  if (!cachedDb || lastConnectionString !== connectionString) {
    const sql = neon(connectionString);
    cachedDb = drizzle(sql, { schema });
    lastConnectionString = connectionString;
  }
  return cachedDb;
}

export const arunDb = new Proxy({} as ReturnType<typeof drizzle>, {
  get(_target, prop) {
    const activeDb = getArunDb();
    const val = (activeDb as unknown as Record<string | symbol, unknown>)[prop];
    return typeof val === "function" ? val.bind(activeDb) : val;
  },
});
