import { describe, it, expect } from "vitest";
import {
  generateMasterKey,
  buildKeyRing,
  sealValue,
  openValue,
  keyIdFor,
  isEncryptedSecret,
} from "../src/config/secrets-core.js";

describe("AES-256-GCM Secrets at Rest", () => {
  it("performs seal -> open round trip successfully", () => {
    const key = generateMasterKey();
    const ring = buildKeyRing(key, null);
    expect(ring).not.toBeNull();

    const sample = `selftest-${Date.now()}-ünïcødé-secret-string`;
    const token = sealValue(sample, ring!);

    expect(isEncryptedSecret(token)).toBe(true);
    expect(token.startsWith("enc:v1:")).toBe(true);
    expect(token.split(":")[2]).toBe(keyIdFor(key));

    const opened = openValue(token, ring, "testSecret");
    expect(opened).toBe(sample);
  });

  it("handles key rotation (decrypts old ciphertext with previous key)", () => {
    const oldKey = generateMasterKey();
    const newKey = generateMasterKey();

    const oldRing = buildKeyRing(oldKey, null);
    const secret = "database-connection-string-production";
    const tokenSealedWithOldKey = sealValue(secret, oldRing!);

    // Rotated ring with new current key and old previous key
    const rotatedRing = buildKeyRing(newKey, oldKey);
    expect(rotatedRing?.currentId).toBe(keyIdFor(newKey));

    const opened = openValue(tokenSealedWithOldKey, rotatedRing, "dbString");
    expect(opened).toBe(secret);
  });

  it("rejects wrong master key", () => {
    const keyA = generateMasterKey();
    const keyB = generateMasterKey();

    const ringA = buildKeyRing(keyA, null);
    const ringB = buildKeyRing(keyB, null);

    const token = sealValue("secret-data", ringA!);
    expect(() => openValue(token, ringB, "test")).toThrow();
  });

  it("rejects tampered ciphertext with AES-GCM authTag failure", () => {
    const key = generateMasterKey();
    const ring = buildKeyRing(key, null);
    const token = sealValue("critical-data", ring!);

    const parts = token.split(":");
    const payload = Buffer.from(parts[3], "base64url");
    payload[payload.length - 1] ^= 0xff; // Corrupt authentication tag

    const corruptedToken = `${parts[0]}:${parts[1]}:${parts[2]}:${payload.toString("base64url")}`;
    expect(() => openValue(corruptedToken, ring, "test")).toThrow(/authentication failed|bad ciphertext/);
  });
});
