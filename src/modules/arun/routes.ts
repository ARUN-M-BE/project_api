import { Router } from "express";
import { ArunController } from "./controllers/arun.controller.js";
import {
  ArunAdminController,
  certificationCrud,
  educationCrud,
  experienceCrud,
  navigationCrud,
  projectCrud,
  sectionCrud,
  serviceCrud,
  skillCategoryCrud,
  skillCrud,
  socialLinkCrud,
  testimonialCrud,
} from "./controllers/arun.admin.js";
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
      legal: `${req.baseUrl}/public/legal/:slug`,
    },
  });
});

const generalLimiter = createRateLimiter({ windowMs: 60000, max: 120 });
const contactLimiter = createRateLimiter({ windowMs: 60000, max: 15 });
const authLimiter = createRateLimiter({ windowMs: 60000, max: 20 });

// ─── Public Endpoints (mounted at both /public/* and /*) ─
arunRouter.get(["/public/bootstrap", "/bootstrap"], generalLimiter, ArunController.getBootstrap);
arunRouter.get(["/public/profile", "/profile"], generalLimiter, ArunController.getPublicProfile);
arunRouter.get(["/public/projects", "/projects"], generalLimiter, ArunController.getPublicProjects);
arunRouter.get(["/public/projects/:slug", "/projects/:slug"], generalLimiter, ArunController.getPublicProjectBySlug);
arunRouter.get(["/public/skills", "/skills"], generalLimiter, ArunController.getPublicSkills);
arunRouter.get(["/public/experience", "/experience"], generalLimiter, ArunController.getPublicExperience);
arunRouter.get(["/public/education", "/education"], generalLimiter, ArunController.getPublicEducation);
arunRouter.get(["/public/certifications", "/certifications"], generalLimiter, ArunController.getPublicCertifications);
arunRouter.get(["/public/services", "/services"], generalLimiter, ArunController.getPublicServices);
arunRouter.get(["/public/testimonials", "/testimonials"], generalLimiter, ArunController.getPublicTestimonials);
arunRouter.get(["/public/social-links", "/social-links"], generalLimiter, ArunController.getPublicSocialLinks);
arunRouter.get(["/public/navigation", "/navigation"], generalLimiter, ArunController.getPublicNavigation);
arunRouter.get(["/public/sections", "/sections"], generalLimiter, ArunController.getPublicSections);
arunRouter.get(["/public/settings", "/settings"], generalLimiter, ArunController.getPublicSettings);
arunRouter.get(["/public/seo", "/seo"], generalLimiter, ArunController.getPublicSeo);
arunRouter.get(["/public/seo/:page", "/seo/:page"], generalLimiter, ArunController.getPublicSeo);
arunRouter.get(["/public/legal", "/legal"], generalLimiter, ArunController.getPublicLegalList);
arunRouter.get(["/public/legal/:slug", "/legal/:slug"], generalLimiter, ArunController.getPublicLegalDocument);

// ─── Contact, Consent & Telemetry ─────────────────────────
arunRouter.post("/contact", contactLimiter, ArunController.submitContact);
arunRouter.post("/consent", contactLimiter, ArunController.submitConsent);
arunRouter.get("/analytics/pageview", generalLimiter, ArunController.getPageViewAnalytics);
arunRouter.post("/analytics/pageview", generalLimiter, ArunController.recordPageView);
arunRouter.get("/integrations/monkeytype", generalLimiter, ArunController.getMonkeytype);
arunRouter.get("/integrations/ipstack", generalLimiter, ArunController.getIpstack);
arunRouter.get("/integrations/resend", generalLimiter, ArunAdminController.getResendHealth);
arunRouter.get("/integrations/upstash", generalLimiter, ArunAdminController.getUpstashHealth);

// ─── Auth ─────────────────────────────────────────────────
arunRouter.post("/auth/login", authLimiter, ArunController.login);
arunRouter.get("/auth/me", requireArunAdmin, ArunController.me);
arunRouter.post("/auth/logout", ArunController.logout);

// ─── Admin CMS Routes ─────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mountCrud(basePath: string, handlers: any) {
  arunRouter.get(basePath, requireArunAdmin, handlers.list);
  arunRouter.post(basePath, requireArunAdmin, handlers.create);
  arunRouter.get(`${basePath}/:id`, requireArunAdmin, handlers.getById);
  arunRouter.put(`${basePath}/:id`, requireArunAdmin, handlers.update);
  arunRouter.delete(`${basePath}/:id`, requireArunAdmin, handlers.remove);
}

// Dashboard & Profile
arunRouter.get("/admin/dashboard", requireArunAdmin, ArunAdminController.getDashboard);
arunRouter.get("/admin/profile", requireArunAdmin, ArunAdminController.getProfile);
arunRouter.put("/admin/profile", requireArunAdmin, ArunAdminController.updateProfile);

// Core Portfolio Collections
mountCrud("/admin/projects", projectCrud);
mountCrud("/admin/skill-categories", skillCategoryCrud);
mountCrud("/admin/skills", skillCrud);
mountCrud("/admin/experience", experienceCrud);
mountCrud("/admin/education", educationCrud);
mountCrud("/admin/certifications", certificationCrud);
mountCrud("/admin/services", serviceCrud);
mountCrud("/admin/testimonials", testimonialCrud);

// Messages
arunRouter.get("/admin/messages", requireArunAdmin, ArunAdminController.getMessages);
arunRouter.patch("/admin/messages/:id", requireArunAdmin, ArunAdminController.updateMessage);
arunRouter.delete("/admin/messages/:id", requireArunAdmin, ArunAdminController.deleteMessage);

// Reorderable Collections (register /reorder before /:id)
arunRouter.patch("/admin/social-links/reorder", requireArunAdmin, ArunAdminController.reorderSocialLinks);
mountCrud("/admin/social-links", socialLinkCrud);

arunRouter.patch("/admin/navigation/reorder", requireArunAdmin, ArunAdminController.reorderNavigation);
mountCrud("/admin/navigation", navigationCrud);

arunRouter.patch("/admin/sections/reorder", requireArunAdmin, ArunAdminController.reorderSections);
arunRouter.post("/admin/sections/:id/duplicate", requireArunAdmin, ArunAdminController.duplicateSection);
arunRouter.patch("/admin/sections/:id/status", requireArunAdmin, ArunAdminController.updateSectionStatus);
mountCrud("/admin/sections", sectionCrud);

// Settings & Theme
arunRouter.get("/admin/settings", requireArunAdmin, ArunAdminController.getSettings);
arunRouter.put("/admin/settings", requireArunAdmin, ArunAdminController.updateSettings);
arunRouter.put("/admin/settings/theme", requireArunAdmin, ArunAdminController.updateTheme);

// Design Studio
arunRouter.put("/admin/design/draft", requireArunAdmin, ArunAdminController.updateDesignDraft);
arunRouter.post("/admin/design/draft/reset", requireArunAdmin, ArunAdminController.resetDesignDraft);
arunRouter.put("/admin/design/select", requireArunAdmin, ArunAdminController.selectDesign);
arunRouter.post("/admin/design/publish", requireArunAdmin, ArunAdminController.publishDesign);
arunRouter.post("/admin/design/rollback", requireArunAdmin, ArunAdminController.rollbackDesign);
arunRouter.put("/admin/design/palette", requireArunAdmin, ArunAdminController.updateDesignPalette);
arunRouter.put("/admin/design/palette-picker", requireArunAdmin, ArunAdminController.updateDesignPalettePicker);
arunRouter.put("/admin/design/viewer-toggle", requireArunAdmin, ArunAdminController.toggleDesignViewer);

// SEO & Legal
arunRouter.get("/admin/seo", requireArunAdmin, ArunAdminController.getSeo);
arunRouter.put("/admin/seo", requireArunAdmin, ArunAdminController.updateSeo);

arunRouter.get("/admin/legal", requireArunAdmin, ArunAdminController.getLegal);
arunRouter.post("/admin/legal", requireArunAdmin, ArunAdminController.createLegal);
arunRouter.put("/admin/legal/:id", requireArunAdmin, ArunAdminController.updateLegal);
arunRouter.delete("/admin/legal/:id", requireArunAdmin, ArunAdminController.deleteLegal);

// Media & Audit Log
arunRouter.get("/admin/media", requireArunAdmin, ArunAdminController.getMedia);
arunRouter.get("/admin/media/auth", requireArunAdmin, ArunController.presignMedia);
arunRouter.post("/admin/media/auth", requireArunAdmin, ArunController.presignMedia);
arunRouter.post("/admin/media/presign", requireArunAdmin, ArunController.presignMedia);
arunRouter.post("/admin/media", requireArunAdmin, ArunController.registerMedia);
arunRouter.delete("/admin/media/:id", requireArunAdmin, ArunAdminController.deleteMedia);
arunRouter.get("/admin/audit-log", requireArunAdmin, ArunController.getAuditLogs);

// Health
arunRouter.get("/health", ArunController.getHealth);
