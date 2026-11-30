import crypto from "node:crypto";
import { getMusicEnv } from "../../../config/music-env.js";
import { fetchWithTimeout } from "../../../lib/http.js";

export function getImageKitAuth() {
  const env = getMusicEnv();
  if (!env.IMAGEKIT_PRIVATE_KEY || !env.IMAGEKIT_PUBLIC_KEY) {
    throw new Error("ImageKit is not fully configured");
  }

  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 1800; // 30 minutes
  const signature = crypto
    .createHmac("sha1", env.IMAGEKIT_PRIVATE_KEY)
    .update(token + expire)
    .digest("hex");

  return {
    token,
    expire,
    signature,
    publicKey: env.IMAGEKIT_PUBLIC_KEY,
  };
}

export async function uploadToImageKit(
  fileBuffer: Buffer,
  fileName: string,
  folder = "/good-music"
): Promise<{ url: string; songURL: string; imageURL: string; fileId: string }> {
  const env = getMusicEnv();
  if (!env.IMAGEKIT_PRIVATE_KEY) {
    throw new Error("ImageKit private key is not configured");
  }

  const authHeader = "Basic " + Buffer.from(env.IMAGEKIT_PRIVATE_KEY + ":").toString("base64");
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(fileBuffer)]), fileName);
  form.append("fileName", fileName);
  form.append("folder", folder);

  const res = await fetchWithTimeout("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    headers: { Authorization: authHeader },
    body: form,
    timeoutMs: 15000,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`ImageKit upload failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { url: string; fileId: string };
  return {
    url: data.url,
    songURL: data.url,
    imageURL: data.url,
    fileId: data.fileId,
  };
}

export async function deleteFromImageKit(fileId: string): Promise<boolean> {
  if (!fileId) return false;
  const env = getMusicEnv();
  if (!env.IMAGEKIT_PRIVATE_KEY) return false;

  const authHeader = "Basic " + Buffer.from(env.IMAGEKIT_PRIVATE_KEY + ":").toString("base64");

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
