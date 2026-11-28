import { Router } from "express";
import { ArunController } from "./controllers/arun.controller.js";
import { requireArunAdmin } from "./auth/jwt.js";
import { createRateLimiter } from "../../middleware/rateLimit.js";

export const arunRouter = Router();

// Root API metadata
arunRouter.get(["/", ""], (req, res) => {
  res.json({
    status: "ok",
    module: "ARUN-2026 Developer Platform CMS API",
    version: "1.0.0",
    docs: "/dashboard",
    endpoints: {
      health: `${req.baseUrl}/health`,
      bootstrap: `${req.baseUrl}/public/bootstrap`,
      profile: `${req.baseUrl}/public/profile`,
      projects: `${req.baseUrl}/public/projects`,
      skills: `${req.baseUrl}/public/skills`,
    },
  });
});

const generalLimiter = createRateLimiter({ windowMs: 60000, max: 120 });
const contactLimiter = createRateLimiter({ windowMs: 60000, max: 15 });
const authLimiter = createRateLimiter({ windowMs: 60000, max: 20 });

// ─── Public Endpoints ─────────────────────────────────────
arunRouter.get("/public/bootstrap", generalLimiter, ArunController.getBootstrap);
arunRouter.get("/public/profile", generalLimiter, ArunController.getPublicProfile);
arunRouter.get("/public/projects", generalLimiter, ArunController.getPublicProjects);
arunRouter.get("/public/projects/:slug", generalLimiter, ArunController.getPublicProjectBySlug);
arunRouter.get("/public/skills", generalLimiter, ArunController.getPublicSkills);
arunRouter.get("/public/experience", generalLimiter, ArunController.getPublicExperience);
arunRouter.get("/public/education", generalLimiter, ArunController.getPublicEducation);
arunRouter.get("/public/certifications", generalLimiter, ArunController.getPublicCertifications);
arunRouter.get("/public/services", generalLimiter, ArunController.getPublicServices);
arunRouter.get("/public/testimonials", generalLimiter, ArunController.getPublicTestimonials);
arunRouter.get("/public/social-links", generalLimiter, ArunController.getPublicSocialLinks);
arunRouter.get("/public/legal/:slug", generalLimiter, ArunController.getPublicLegalDocument);

// Contact & Telemetry
arunRouter.post("/contact", contactLimiter, ArunController.submitContact);
arunRouter.post("/analytics/pageview", generalLimiter, ArunController.recordPageView);
arunRouter.get("/integrations/monkeytype", generalLimiter, ArunController.getMonkeytype);
arunRouter.get("/integrations/ipstack", generalLimiter, ArunController.getIpstack);

// Auth
arunRouter.post("/auth/login", authLimiter, ArunController.login);
arunRouter.get("/auth/me", requireArunAdmin, ArunController.me);
arunRouter.post("/auth/logout", ArunController.logout);

// Admin CMS Routes
arunRouter.get("/admin/projects", requireArunAdmin, ArunController.getAdminProjects);
arunRouter.post("/admin/projects", requireArunAdmin, ArunController.createAdminProject);
arunRouter.put("/admin/projects/:id", requireArunAdmin, ArunController.updateAdminProject);
arunRouter.delete("/admin/projects/:id", requireArunAdmin, ArunController.deleteAdminProject);

arunRouter.get("/admin/media/auth", requireArunAdmin, ArunController.presignMedia);
arunRouter.post("/admin/media/auth", requireArunAdmin, ArunController.presignMedia);
arunRouter.post("/admin/media/presign", requireArunAdmin, ArunController.presignMedia);
arunRouter.post("/admin/media", requireArunAdmin, ArunController.registerMedia);
arunRouter.get("/admin/audit-log", requireArunAdmin, ArunController.getAuditLogs);

// Health
arunRouter.get("/health", ArunController.getHealth);
