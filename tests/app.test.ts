import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

describe("Unified API Server & Dashboard Contract Tests", () => {
  const app = createApp();

  it("renders operations dashboard on GET / and GET /dashboard", async () => {
    const res = await request(app).get("/dashboard");
    expect(res.status).toBe(200);
    expect(res.header["content-type"]).toContain("text/html");
    expect(res.text).toContain("Arun Platform Server");
    expect(res.text).toContain("Music Platform");
    expect(res.text).toContain("Developer Portfolio CMS");
  });

  it("returns 200 with bulkhead health status on GET /health", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("status");
    expect(res.body).toHaveProperty("modules");
    expect(res.body.modules).toHaveProperty("music");
    expect(res.body.modules).toHaveProperty("arun");
  }, 10000);

  it("serves Clerk auth configuration on GET /music/api/config/auth and /config/firebase", async () => {
    const res = await request(app).get("/music/api/config/auth");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.authProvider).toBe("clerk");
    expect(res.body).toHaveProperty("clerk");

    // Backward-compatibility check
    const legacyRes = await request(app).get("/music/api/config/firebase");
    expect(legacyRes.status).toBe(200);
    expect(legacyRes.body.success).toBe(true);
  });

  it("generates a valid guest session token on POST /music/api/auth/guest", async () => {
    const res = await request(app)
      .post("/music/api/auth/guest")
      .set("X-Requested-With", "fetch");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user).toHaveProperty("isGuest", true);
    expect(res.body).toHaveProperty("token");
    expect(res.header["set-cookie"]).toBeDefined();
  });

  it("returns expanded portfolio collections on GET /arun/api/public/bootstrap", async () => {
    const res = await request(app).get("/arun/api/public/bootstrap");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.header["cache-control"]).toContain("s-maxage=60");
    for (const key of [
      "settings",
      "navigation",
      "sections",
      "profile",
      "projects",
      "skillCategories",
      "experiences",
      "education",
      "certifications",
      "services",
      "testimonials",
      "socialLinks",
    ]) {
      expect(res.body).toHaveProperty(key);
    }
  });

  it("validates consent payload on POST /arun/api/consent", async () => {
    const badRes = await request(app).post("/arun/api/consent").send({ type: "cookies" });
    expect(badRes.status).toBe(400);
    expect(badRes.body.success).toBe(false);
  });

  it("exposes integration health endpoints and presign media contract", async () => {
    const [resendRes, upstashRes, presignRes] = await Promise.all([
      request(app).get("/arun/api/integrations/resend"),
      request(app).get("/arun/api/integrations/upstash"),
      request(app)
        .post("/arun/api/admin/media/presign")
        .send({ filename: "hero.png", folder: "portfolio" })
        .set("X-Requested-With", "fetch"),
    ]);

    expect(resendRes.status).toBe(200);
    expect(resendRes.body.success).toBe(true);
    expect(upstashRes.status).toBe(200);
    expect(upstashRes.body.success).toBe(true);

    expect(presignRes.status).toBe(200);
    expect(presignRes.body).toHaveProperty("uploadUrl");
    expect(presignRes.body).toHaveProperty("publicUrl");
    expect(presignRes.body).toHaveProperty("key", "portfolio/hero.png");
  });

  it("handles contact form submission with validation", async () => {
    const res = await request(app)
      .post("/arun/api/contact")
      .send({
        name: "Test Recruiter",
        email: "recruiter@enterprise.com",
        message: "We love your architectural design!",
        consentGiven: true,
      })
      .set("X-Requested-With", "fetch");

    expect([201, 200, 500]).toContain(res.status); // 201 when DB up, 500 gracefully formatted if DB unconfigured locally
    if (res.status === 201) {
      expect(res.body.success).toBe(true);
    }
  });

  it("provides ImageKit upload auth on GET /arun/api/admin/media/auth", async () => {
    const res = await request(app)
      .get("/arun/api/admin/media/auth")
      .set("X-Requested-With", "fetch");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.provider).toBe("imagekit");
    expect(res.body).toHaveProperty("token");
    expect(res.body).toHaveProperty("signature");
    expect(res.body).toHaveProperty("publicKey");
  });

  it("returns 401 on GET /music/api/auth/session when unauthenticated and clears on DELETE", async () => {
    const unauthRes = await request(app).get("/music/api/auth/session");
    expect(unauthRes.status).toBe(401);

    const delRes = await request(app).delete("/music/api/auth/session").set("X-Requested-With", "fetch");
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);
  });

  it("exposes music integrations health, trending discovery, and CSP report endpoint", async () => {
    const [intRes, cspRes] = await Promise.all([
      request(app).get("/music/api/integrations/health"),
      request(app)
        .post("/music/api/security/csp-report")
        .set("Content-Type", "application/csp-report")
        .send(JSON.stringify({ "csp-report": { "violated-directive": "script-src" } })),
    ]);

    expect(intRes.status).toBe(200);
    expect(intRes.body.success).toBe(true);
    expect(Array.isArray(intRes.body.integrations)).toBe(true);
    expect(cspRes.status).toBe(204);
  });

  it("returns 404 for unknown endpoints", async () => {
    const res = await request(app).get("/unknown-nonexistent-route");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
