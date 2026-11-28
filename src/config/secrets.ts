import {
  MASTER_KEY_ENV,
  PREVIOUS_MASTER_KEY_ENV,
  STRICT_ENV,
  buildKeyRing,
  isEncryptedSecret,
  openValue,
  type KeyRing,
} from "./secrets-core.js";

export class SecretsError extends Error {
  readonly variable: string;

  constructor(variable: string, message: string) {
    super(message);
    this.name = "SecretsError";
    this.variable = variable;
  }
}

const plaintextCache = new Map<string, string>();
let ringCache: { signature: string; ring: KeyRing | null } | null = null;

function loadKeyRing(): KeyRing | null {
  const current = process.env[MASTER_KEY_ENV];
  const previous = process.env[PREVIOUS_MASTER_KEY_ENV];
  const signature = `${current ?? ""}\u0000${previous ?? ""}`;

  if (ringCache?.signature === signature) return ringCache.ring;

  const ring = buildKeyRing(current, previous);
  ringCache = { signature, ring };
  return ring;
}

export function isStrictSecretsMode(): boolean {
  const raw = process.env[STRICT_ENV];
  if (typeof raw !== "string") return false;
  return ["1", "true", "yes", "on"].includes(raw.trim().toLowerCase());
}

export function readSecret(name: string): string | undefined {
  const raw = process.env[name];
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined;

  if (isEncryptedSecret(trimmed)) {
    const cached = plaintextCache.get(trimmed);
    if (cached) return cached;

    const ring = loadKeyRing();
    try {
      const opened = openValue(trimmed, ring, name);
      if (plaintextCache.size < 500) {
        plaintextCache.set(trimmed, opened);
      }
      return opened;
    } catch (err: unknown) {
      if (isStrictSecretsMode()) {
        throw new SecretsError(name, err instanceof Error ? err.message : String(err));
      }
      console.warn(`[Secrets] Unable to decrypt secret "${name}" (master key missing or invalid); skipping.`);
      return undefined;
    }
  }

  if (isStrictSecretsMode() && process.env.NODE_ENV === "production") {
    throw new SecretsError(name, `Secret "${name}" is plaintext while SECRETS_STRICT is enabled`);
  }

  return trimmed;
}

export function readSecretSafe(name: string): string | undefined {
  try {
    return readSecret(name);
  } catch {
    return undefined;
  }
}

export function getSecretsDiagnostics() {
  const ring = loadKeyRing();
  return {
    masterKeyConfigured: !!process.env[MASTER_KEY_ENV],
    previousKeyConfigured: !!process.env[PREVIOUS_MASTER_KEY_ENV],
    strictMode: isStrictSecretsMode(),
    activeKeyId: ring?.currentId ?? null,
  };
}
