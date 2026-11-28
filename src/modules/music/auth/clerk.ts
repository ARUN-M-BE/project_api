import { createClerkClient, verifyToken } from "@clerk/backend";
import { getMusicEnv } from "../../../config/music-env.js";

let clerkClientInstance: ReturnType<typeof createClerkClient> | null = null;

export function getClerkClient() {
  const env = getMusicEnv();
  if (!clerkClientInstance) {
    if (!env.CLERK_SECRET_KEY) {
      throw new Error("CLERK_SECRET_KEY is not configured.");
    }
    clerkClientInstance = createClerkClient({
      secretKey: env.CLERK_SECRET_KEY,
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
    });
  }
  return clerkClientInstance;
}

export interface ClerkUserClaims {
  userId: string;
  email: string;
  name: string;
  imageURL?: string;
  emailVerified: boolean;
}

/**
 * Verify a Clerk session token or client JWT.
 */
export async function verifyClerkToken(token: string): Promise<ClerkUserClaims> {
  const env = getMusicEnv();

  // 1. Try direct JWT verification with Clerk backend
  if (env.CLERK_SECRET_KEY) {
    try {
      const verified = await verifyToken(token, {
        secretKey: env.CLERK_SECRET_KEY,
        jwtKey: env.CLERK_JWT_KEY,
      });

      const sub = verified.sub;
      if (!sub) throw new Error("Clerk token missing subject (sub)");

      // Fetch user profile from Clerk API
      try {
        const client = getClerkClient();
        const user = await client.users.getUser(sub);
        const primaryEmail =
          user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress ||
          user.emailAddresses[0]?.emailAddress ||
          "";

        return {
          userId: user.id,
          email: primaryEmail,
          name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.username || "Listener",
          imageURL: user.imageUrl,
          emailVerified: user.emailAddresses.some((e) => e.verification?.status === "verified"),
        };
      } catch {
        // Fallback claims directly from token payload
        return {
          userId: sub,
          email: (verified as Record<string, unknown>).email as string || "",
          name: (verified as Record<string, unknown>).name as string || "Listener",
          emailVerified: true,
        };
      }
    } catch (err) {
      console.warn("[Clerk] Token verification error:", err);
      throw new Error("Invalid or expired Clerk token");
    }
  }

  throw new Error("Clerk is not configured on this server");
}
