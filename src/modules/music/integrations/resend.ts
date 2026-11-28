import { getMusicEnv } from "../../../config/music-env.js";
import { fetchWithTimeout } from "../../../lib/http.js";

export async function sendUserApprovalEmail(userEmail: string, userName: string): Promise<boolean> {
  const env = getMusicEnv();
  if (!env.RESEND_API_KEY) return false;

  try {
    const res = await fetchWithTimeout("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.RESEND_FROM,
        to: [userEmail],
        subject: "Your Good Music Account Has Been Approved!",
        html: `<p>Hello ${userName},</p><p>Your account on Good Music has been approved by the administrators. You can now stream unlimited high-fidelity tracks!</p>`,
      }),
      timeoutMs: 5000,
    });
    return res.ok;
  } catch (err) {
    console.warn("[Resend] User approval email error:", err);
    return false;
  }
}
