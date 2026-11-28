import crypto from "node:crypto";
import { readSecret } from "../../../config/secrets.js";
import { fetchWithTimeout } from "../../../lib/http.js";

export function getArunImageKitAuth() {
  const privateKey = readSecret("IMAGEKIT_PRIVATE_KEY") || process.env.IMAGEKIT_PRIVATE_KEY;
  const publicKey = process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY || process.env.IMAGEKIT_PUBLIC_KEY;
  const urlEndpoint = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT || process.env.IMAGEKIT_URL_ENDPOINT || "https://ik.imagekit.io/gmusic";

  if (!privateKey || !publicKey) {
    throw new Error("ImageKit is not fully configured (IMAGEKIT_PUBLIC_KEY or IMAGEKIT_PRIVATE_KEY missing).");
  }

  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 1800; // 30 minutes
  const signature = crypto
    .createHmac("sha1", privateKey)
    .update(token + expire)
    .digest("hex");

  return {
    token,
    expire,
    signature,
    publicKey,
    urlEndpoint,
    uploadUrl: "https://upload.imagekit.io/api/v1/files/upload",
  };
}

export async function deleteArunImageKitFile(fileId: string): Promise<boolean> {
  if (!fileId) return false;
  const privateKey = readSecret("IMAGEKIT_PRIVATE_KEY") || process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) return false;

  const authHeader = "Basic " + Buffer.from(privateKey + ":").toString("base64");
  try {
    const res = await fetchWithTimeout(`https://api.imagekit.io/v1/files/${fileId}`, {
      method: "DELETE",
      headers: { Authorization: authHeader },
      timeoutMs: 5000,
    });
    return res.ok;
  } catch {
    return false;
  }
}
