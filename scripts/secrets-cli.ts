#!/usr/bin/env node
/**
 * Secrets Operator CLI: AES-256-GCM Envelope Encryption
 * Usage:
 *   tsx scripts/secrets-cli.ts keygen
 *   tsx scripts/secrets-cli.ts seal <value>
 *   tsx scripts/secrets-cli.ts test
 */
import {
  generateMasterKey,
  buildKeyRing,
  sealValue,
  openValue,
  keyIdFor,
} from "../src/config/secrets-core.js";

const command = process.argv[2] || "help";

switch (command) {
  case "keygen": {
    const key = generateMasterKey();
    console.log(`\nNew 32-byte SECRETS_MASTER_KEY:\n${key}\n`);
    console.log(`Derived Key ID: ${keyIdFor(key)}`);
    console.log(`Add this key to your Vercel / Render environment variables or .env file.`);
    break;
  }
  case "seal": {
    const value = process.argv[3];
    const masterKey = process.env.SECRETS_MASTER_KEY;
    if (!value) {
      console.error("Usage: tsx scripts/secrets-cli.ts seal <plaintext_value>");
      process.exit(1);
    }
    if (!masterKey) {
      console.error("Error: SECRETS_MASTER_KEY environment variable is required to seal values.");
      process.exit(1);
    }
    const ring = buildKeyRing(masterKey, null);
    const token = sealValue(value, ring!);
    console.log(`\nSealed ciphertext token:\n${token}\n`);
    break;
  }
  case "test": {
    console.log("[Secrets] Running cryptographic test suite...");
    const key = generateMasterKey();
    const ring = buildKeyRing(key, null);
    const testSecret = "test-secret-value-123";
    const token = sealValue(testSecret, ring!);
    const opened = openValue(token, ring, "test");
    if (opened === testSecret) {
      console.log("[PASS] AES-256-GCM seal/open round trip verified.");
      process.exit(0);
    } else {
      console.error("[FAIL] Round trip mismatch!");
      process.exit(1);
    }
    break;
  }
  default:
    console.log(`
Secrets Management CLI:
  tsx scripts/secrets-cli.ts keygen   Generate a 32-byte AES-GCM master key
  tsx scripts/secrets-cli.ts seal     Seal a value using SECRETS_MASTER_KEY
  tsx scripts/secrets-cli.ts test     Run self-test
`);
}
