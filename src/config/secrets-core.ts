import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";

export const SECRET_PREFIX = "enc:v1:";
export const MASTER_KEY_ENV = "SECRETS_MASTER_KEY";
export const PREVIOUS_MASTER_KEY_ENV = "SECRETS_MASTER_KEY_PREVIOUS";
export const STRICT_ENV = "SECRETS_STRICT";

const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_ID_CONTEXT = "good-music/secrets/v1";

export interface KeyRing {
  currentId: string;
  keys: Map<string, Buffer>;
}

export function isEncryptedSecret(value: unknown): boolean {
  return typeof value === "string" && value.startsWith(SECRET_PREFIX);
}

export function parseMasterKey(raw: string | undefined | null): Buffer | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  if (/^[0-9a-fA-F]{64}$/.test(value)) return Buffer.from(value, "hex");

  for (const encoding of ["base64url", "base64"] as const) {
    const decoded = Buffer.from(value, encoding);
    if (decoded.length === KEY_BYTES) return decoded;
  }
  return null;
}

export function generateMasterKey(): string {
  return randomBytes(KEY_BYTES).toString("base64url");
}

export function keyIdFor(masterKey: Buffer | string): string {
  const buf = typeof masterKey === "string" ? parseMasterKey(masterKey) : masterKey;
  if (!buf) throw new Error("Invalid master key for keyId derivation");
  return createHmac("sha256", buf)
    .update(KEY_ID_CONTEXT)
    .digest("base64url")
    .slice(0, 8);
}

export function buildKeyRing(
  current: string | undefined | null,
  previous: string | undefined | null
): KeyRing | null {
  const currentKey = parseMasterKey(current);
  if (!currentKey) return null;

  const currentId = keyIdFor(currentKey);
  const keys = new Map<string, Buffer>();
  keys.set(currentId, currentKey);

  const prevKey = parseMasterKey(previous);
  if (prevKey) {
    const prevId = keyIdFor(prevKey);
    keys.set(prevId, prevKey);
  }

  return { currentId, keys };
}

export function sealValue(plaintext: string, ring: KeyRing): string {
  const key = ring.keys.get(ring.currentId);
  if (!key) throw new Error("KeyRing does not contain key for currentId");

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.from(plaintext, "utf8")),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([iv, ciphertext, tag]);

  return `${SECRET_PREFIX}${ring.currentId}:${payload.toString("base64url")}`;
}

export function openValue(token: string, ring: KeyRing | null, variableName = "secret"): string {
  if (!isEncryptedSecret(token)) {
    throw new Error(`Invalid token format for ${variableName}`);
  }
  if (!ring) {
    throw new Error(`Cannot decrypt ${variableName}: no master key configured`);
  }

  const parts = token.split(":");
  if (parts.length !== 4 || parts[0] !== "enc" || parts[1] !== "v1") {
    throw new Error(`Malformed encrypted secret for ${variableName}`);
  }

  const [, , keyId, encodedPayload] = parts;
  const key = ring.keys.get(keyId);
  if (!key) {
    throw new Error(`Unknown keyId "${keyId}" for ${variableName}; key may have been rotated out`);
  }

  const payload = Buffer.from(encodedPayload, "base64url");
  if (payload.length < IV_BYTES + TAG_BYTES) {
    throw new Error(`Payload too short for ${variableName}`);
  }

  const iv = payload.subarray(0, IV_BYTES);
  const tag = payload.subarray(payload.length - TAG_BYTES);
  const ciphertext = payload.subarray(IV_BYTES, payload.length - TAG_BYTES);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  try {
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString("utf8");
  } catch {
    throw new Error(`Failed to decrypt ${variableName}: authentication failed or bad ciphertext`);
  }
}
