import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getMusicEnv } from "../../../config/music-env.js";

export const SESSION_COOKIE_NAME = "gm_session";
const TOKEN_PREFIX = "gm1";

export interface SessionPayload {
  v: string;
  sub: string;
  uid: string;
  email: string;
  name: string;
  role: "admin" | "member" | "superadmin";
  status: "approved" | "pending";
  imageURL?: string;
  iat: number;
  exp: number;
  jti: string;
}

export function toBase64Url(buf: Buffer): string {
  return buf.toString("base64url");
}

export function fromBase64Url(str: string): Buffer {
  return Buffer.from(str, "base64url");
}

export function createHmacSha256(secret: string, data: string): Buffer {
  return createHmac("sha256", secret).update(data).digest();
}

export async function createSessionToken(input: {
  sub: string;
  uid: string;
  email: string;
  name: string;
  role: "admin" | "member" | "superadmin";
  status: "approved" | "pending";
  imageURL?: string;
}): Promise<string> {
  const env = getMusicEnv();
  const now = Math.floor(Date.now() / 1000);

  const payload: SessionPayload = {
    v: env.SESSION_VERSION,
    sub: input.sub,
    uid: input.uid,
    email: input.email.toLowerCase(),
    name: input.name,
    role: input.role,
    status: input.status,
    imageURL: input.imageURL,
    iat: now,
    exp: now + env.SESSION_TTL_SECONDS,
    jti: randomBytes(12).toString("hex"),
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signingInput = `${TOKEN_PREFIX}.${encodedPayload}`;
  const signature = createHmacSha256(env.SESSION_SECRET, signingInput).toString("base64url");

  return `${signingInput}.${signature}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<{ valid: true; payload: SessionPayload } | { valid: false; reason: string }> {
  if (!token) return { valid: false, reason: "missing_token" };

  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) {
    return { valid: false, reason: "malformed_token" };
  }

  const [, encodedPayload, encodedSignature] = parts;
  const env = getMusicEnv();
  const expectedSignature = createHmacSha256(env.SESSION_SECRET, `${TOKEN_PREFIX}.${encodedPayload}`).toString("base64url");

  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const providedBuf = Buffer.from(encodedSignature, "utf8");

  if (expectedBuf.length !== providedBuf.length || !timingSafeEqual(expectedBuf, providedBuf)) {
    return { valid: false, reason: "bad_signature" };
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as SessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
      return { valid: false, reason: "expired_token" };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: "invalid_payload_json" };
  }
}
