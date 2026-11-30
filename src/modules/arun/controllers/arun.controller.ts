import type { Request, Response } from "express";
import { arunDb } from "../db/client.js";
import * as schema from "../db/schema.js";
import { eq, desc, and } from "drizzle-orm";
import {
  fallbackProfile,
  fallbackProjects,
  fallbackSkillCategories,
  fallbackSkills,
  fallbackNavigation,
  fallbackWebsiteSections,
  fallbackSocialLinks,
  fallbackSiteSettings,
} from "../db/fallback-data.js";
import {
  verifyPassword,
  createAdminJwt,
  ARUN_ADMIN_COOKIE,
  type AuthenticatedArunRequest,
} from "../auth/jwt.js";
import { getArunImageKitAuth } from "../integrations/imagekit.js";
import { getMonkeytypeStats, resolveGeoIp } from "../integrations/telemetry.js";
import { fetchWithTimeout } from "../../../lib/http.js";
import { safeWaitUntil } from "../../../lib/waitUntil.js";
import { getArunEnv } from "../../../config/arun-env.js";
import { computePageViewAnalytics } from "./arun.admin.js";
import { logAudit, paginatedQuery, triggerClientRevalidation } from "./arun.crud.js";

export const ArunController = {
  // ─── 1. Public Reads & Bootstrap ──────────────────────────
  async getBootstrap(req: Request, res: Response) {
    try {
      const [
        settingsRows,
        navRows,
        sectionsRows,
        profileRows,
        projectRows,
        skillCatRows,
        skillRows,
        experienceRows,
        educationRows,
        certificationRows,
        serviceRows,
        testimonialRows,
        socialRows,
      ] = await Promise.all([
        arunDb.select().from(schema.siteSettings),
        arunDb.select().from(schema.navigation).where(eq(schema.navigation.status, "published")).orderBy(schema.navigation.sortOrder),
        arunDb.select().from(schema.websiteSections).where(eq(schema.websiteSections.status, "published")).orderBy(schema.websiteSections.sortOrder),
        arunDb.select().from(schema.profile).where(eq(schema.profile.status, "published")).limit(1),
        arunDb.select().from(schema.projects).where(eq(schema.projects.status, "published")).orderBy(schema.projects.sortOrder),
        arunDb.select().from(schema.skillCategories).where(eq(schema.skillCategories.status, "published")).orderBy(schema.skillCategories.sortOrder),
        arunDb.select().from(schema.skills).where(eq(schema.skills.status, "published")).orderBy(schema.skills.sortOrder),
        arunDb.select().from(schema.experience).where(eq(schema.experience.status, "published")).orderBy(desc(schema.experience.startDate)),
        arunDb.select().from(schema.education).where(eq(schema.education.status, "published")).orderBy(desc(schema.education.startDate)),
        arunDb.select().from(schema.certifications).where(eq(schema.certifications.status, "published")).orderBy(desc(schema.certifications.issueDate)),
        arunDb.select().from(schema.services).where(eq(schema.services.status, "published")).orderBy(schema.services.sortOrder),
        arunDb.select().from(schema.testimonials).where(eq(schema.testimonials.status, "published")).orderBy(schema.testimonials.sortOrder),
        arunDb.select().from(schema.socialLinks).where(eq(schema.socialLinks.status, "published")).orderBy(schema.socialLinks.sortOrder),
      ]);

      const settingsMap = settingsRows.reduce<Record<string, unknown>>((acc, row) => {
        acc[row.key] = row.value;
        return acc;
      }, {});

      const rawCategories = skillCatRows.length > 0 ? skillCatRows : fallbackSkillCategories;
      const rawSkills = skillRows.length > 0 ? skillRows : fallbackSkills;
      const skillCategories = rawCategories.map((cat) => ({
        ...cat,
        skills: rawSkills.filter((s) => (s as { categoryId?: string | null }).categoryId === cat.id),
      }));

      res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
      res.json({
        success: true,
        settings: Object.keys(settingsMap).length > 0 ? settingsMap : fallbackSiteSettings,
        navigation: navRows.length > 0 ? navRows : fallbackNavigation,
        sections: sectionsRows.length > 0 ? sectionsRows : fallbackWebsiteSections,
        profile: profileRows[0] ?? fallbackProfile,
        projects: projectRows.length > 0 ? projectRows : fallbackProjects,
        skillCategories,
        experiences: experienceRows,
        education: educationRows,
        certifications: certificationRows,
        services: serviceRows,
        testimonials: testimonialRows,
        socialLinks: socialRows.length > 0 ? socialRows : fallbackSocialLinks,
      });
    } catch {
      const skillCategories = fallbackSkillCategories.map((cat) => ({
        ...cat,
        skills: fallbackSkills.filter((s) => (s as { categoryId?: string | null }).categoryId === cat.id),
      }));
      res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
      res.setHeader("X-Data-Source", "fallback");
      res.json({
        success: true,
        settings: fallbackSiteSettings,
        navigation: fallbackNavigation,
        sections: fallbackWebsiteSections,
        profile: fallbackProfile,
        projects: fallbackProjects,
        skillCategories,
        experiences: [],
        education: [],
        certifications: [],
        services: [],
        testimonials: [],
        socialLinks: fallbackSocialLinks,
      });
    }
  },

  async getPublicProfile(req: Request, res: Response) {
    try {
      const [row] = await arunDb.select().from(schema.profile).where(eq(schema.profile.status, "published")).limit(1);
      if (row) {
        res.json({ success: true, profile: row });
        return;
      }
    } catch {
      // Fallback
    }
    res.setHeader("X-Data-Source", "fallback");
    res.json({ success: true, profile: fallbackProfile });
  },

  async getPublicProjects(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.projects).where(eq(schema.projects.status, "published")).orderBy(schema.projects.sortOrder);
      if (rows.length > 0) {
        res.json({ success: true, projects: rows });
        return;
      }
    } catch {
      // Fallback
    }
    res.setHeader("X-Data-Source", "fallback");
    res.json({ success: true, projects: fallbackProjects });
  },

  async getPublicProjectBySlug(req: Request, res: Response) {
    const { slug } = req.params;
    try {
      const [row] = await arunDb.select().from(schema.projects).where(and(eq(schema.projects.slug, slug), eq(schema.projects.status, "published"))).limit(1);
      if (row) {
        res.json({ success: true, project: row });
        return;
      }
    } catch {
      // Fallback
    }

    const fallback = fallbackProjects.find((p) => p.slug === slug);
    if (fallback) {
      res.setHeader("X-Data-Source", "fallback");
      res.json({ success: true, project: fallback });
      return;
    }
    res.status(404).json({ success: false, error: "Project not found" });
  },

  async getPublicSkills(req: Request, res: Response) {
    try {
      const [categories, skillList] = await Promise.all([
        arunDb.select().from(schema.skillCategories).where(eq(schema.skillCategories.status, "published")).orderBy(schema.skillCategories.sortOrder),
        arunDb.select().from(schema.skills).where(eq(schema.skills.status, "published")).orderBy(schema.skills.sortOrder),
      ]);
      if (categories.length > 0) {
        res.json({ success: true, categories, skills: skillList });
        return;
      }
    } catch {
      // Fallback
    }
    res.setHeader("X-Data-Source", "fallback");
    res.json({ success: true, categories: fallbackSkillCategories, skills: fallbackSkills });
  },

  async getPublicExperience(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.experience).where(eq(schema.experience.status, "published")).orderBy(desc(schema.experience.startDate));
      res.json({ success: true, experience: rows });
    } catch {
      res.json({ success: true, experience: [] });
    }
  },

  async getPublicEducation(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.education).where(eq(schema.education.status, "published")).orderBy(desc(schema.education.startDate));
      res.json({ success: true, education: rows });
    } catch {
      res.json({ success: true, education: [] });
    }
  },

  async getPublicCertifications(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.certifications).where(eq(schema.certifications.status, "published")).orderBy(desc(schema.certifications.issueDate));
      res.json({ success: true, certifications: rows });
    } catch {
      res.json({ success: true, certifications: [] });
    }
  },

  async getPublicServices(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.services).where(eq(schema.services.status, "published")).orderBy(schema.services.sortOrder);
      res.json({ success: true, services: rows });
    } catch {
      res.json({ success: true, services: [] });
    }
  },

  async getPublicTestimonials(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.testimonials).where(eq(schema.testimonials.status, "published")).orderBy(schema.testimonials.sortOrder);
      res.json({ success: true, testimonials: rows });
    } catch {
      res.json({ success: true, testimonials: [] });
    }
  },

  async getPublicSocialLinks(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.socialLinks).where(eq(schema.socialLinks.status, "published")).orderBy(schema.socialLinks.sortOrder);
      res.json({ success: true, socialLinks: rows.length > 0 ? rows : fallbackSocialLinks });
    } catch {
      res.json({ success: true, socialLinks: fallbackSocialLinks });
    }
  },

  async getPublicNavigation(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.navigation).where(eq(schema.navigation.status, "published")).orderBy(schema.navigation.sortOrder);
      res.json({ success: true, navigation: rows.length > 0 ? rows : fallbackNavigation });
    } catch {
      res.json({ success: true, navigation: fallbackNavigation });
    }
  },

  async getPublicSections(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.websiteSections).where(eq(schema.websiteSections.status, "published")).orderBy(schema.websiteSections.sortOrder);
      res.json({ success: true, sections: rows.length > 0 ? rows : fallbackWebsiteSections });
    } catch {
      res.json({ success: true, sections: fallbackWebsiteSections });
    }
  },

  async getPublicSettings(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.siteSettings);
      const settingsMap = rows.reduce<Record<string, unknown>>((acc, row) => {
        acc[row.key] = row.value;
        return acc;
      }, {});
      res.json({ success: true, settings: Object.keys(settingsMap).length > 0 ? settingsMap : fallbackSiteSettings });
    } catch {
      res.json({ success: true, settings: fallbackSiteSettings });
    }
  },

  async getPublicSeo(req: Request, res: Response) {
    const page = req.params.page || (req.query.page ? String(req.query.page) : undefined);
    try {
      if (page) {
        const [row] = await arunDb.select().from(schema.seoMetadata).where(eq(schema.seoMetadata.page, page)).limit(1);
        res.json({ success: true, seo: row || null });
        return;
      }
      const rows = await arunDb.select().from(schema.seoMetadata);
      res.json({ success: true, seo: rows });
    } catch {
      res.json({ success: true, seo: page ? null : [] });
    }
  },

  async getPublicLegalList(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.legalDocuments).where(eq(schema.legalDocuments.status, "published"));
      res.json({ success: true, documents: rows });
    } catch {
      res.json({ success: true, documents: [] });
    }
  },

  async getPublicLegalDocument(req: Request, res: Response) {
    const { slug } = req.params;
    try {
      const [row] = await arunDb.select().from(schema.legalDocuments).where(and(eq(schema.legalDocuments.slug, slug), eq(schema.legalDocuments.status, "published"))).limit(1);
      if (row) {
        res.json({ success: true, document: row });
        return;
      }
    } catch {
      // Fallback
    }
    res.status(404).json({ success: false, error: "Legal document not found" });
  },

  // ─── 2. Contact & Telemetry ──────────────────────────────
  async submitContact(req: Request, res: Response) {
    const { name, email, subject, message, phone, company, consentGiven, hp } = req.body;

    // Honeypot spam check
    if (hp) {
      res.json({ success: true, message: "Message received" });
      return;
    }

    if (!name || !email || !message) {
      res.status(400).json({ success: false, error: "Name, email, and message are required" });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress;

    try {
      const [msg] = await arunDb
        .insert(schema.contactMessages)
        .values({
          name,
          email,
          subject: subject || "Inquiry from Portfolio",
          message,
          phone,
          company,
          consentGiven: Boolean(consentGiven),
          ipAddress: clientIp,
          userAgent: req.header("user-agent"),
        })
        .returning();

      // Send email via Resend if configured
      const env = getArunEnv();
      if (env.RESEND_API_KEY) {
        safeWaitUntil(
          fetchWithTimeout("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${env.RESEND_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: env.RESEND_FROM_EMAIL,
              to: [env.ADMIN_EMAIL],
              subject: `[Portfolio Inquiry] ${subject || name}`,
              html: `<p><strong>Name:</strong> ${name}</p><p><strong>Email:</strong> ${email}</p><p><strong>Message:</strong><br>${message}</p>`,
            }),
            timeoutMs: 5000,
          }).catch((err) => console.warn("[Resend] Contact email error:", err))
        );
      }

      await logAudit(undefined, "SUBMIT_MESSAGE", "contact_messages", msg?.id, { name, email }, clientIp);
      res.status(201).json({ success: true, message: "Thank you for reaching out! Your message has been received." });
    } catch (err) {
      res.status(500).json({ success: false, error: "Failed to store message", details: (err as Error).message });
    }
  },

  async recordPageView(req: Request, res: Response) {
    const { path, referrer, visitorHash } = req.body;
    const clientIp = req.ip || req.socket.remoteAddress || "127.0.0.1";

    safeWaitUntil(
      (async () => {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const geo = (await resolveGeoIp(clientIp)) as any;
          await arunDb.insert(schema.pageViews).values({
            path: path || "/",
            referrer: referrer || null,
            countryCode: geo?.country_code || geo?.countryCode || null,
            countryName: geo?.country_name || geo?.countryName || null,
            city: geo?.city || null,
            visitorHash: visitorHash || null,
          });
        } catch {
          // Ignore
        }
      })()
    );

    res.status(204).end();
  },

  async getPageViewAnalytics(req: Request, res: Response) {
    try {
      const data = await computePageViewAnalytics();
      res.json({
        success: true,
        data: {
          total: data.total,
          today: data.today,
          uniqueVisitors: data.uniqueVisitors,
          topCountries: data.topCountries,
          topPaths: data.topPaths,
          daily: data.daily,
        },
      });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async submitConsent(req: Request, res: Response) {
    const { type, consentGiven, preferences } = req.body || {};
    if (!type || typeof consentGiven !== "boolean") {
      res.status(400).json({ success: false, error: "type and boolean consentGiven are required" });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || null;
    const userAgent = req.header("user-agent") || null;

    try {
      await arunDb.insert(schema.consentRecords).values({
        type: String(type),
        consentGiven,
        preferences: preferences ?? null,
        ipAddress: clientIp,
        userAgent,
      });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async getMonkeytype(req: Request, res: Response) {
    const stats = await getMonkeytypeStats();
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=180");
    res.json({ success: true, stats });
  },

  async getIpstack(req: Request, res: Response) {
    const clientIp = req.ip || req.socket.remoteAddress || "127.0.0.1";
    const geo = await resolveGeoIp(clientIp);
    res.json({ success: true, geo });
  },

  // ─── 3. Admin Authentication ──────────────────────────────
  async login(req: Request, res: Response) {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ success: false, error: "Email and password are required" });
      return;
    }

    const env = getArunEnv();

    try {
      const [admin] = await arunDb
        .select()
        .from(schema.adminUsers)
        .where(eq(schema.adminUsers.email, email.toLowerCase().trim()))
        .limit(1);

      let isValid = false;
      let userObj = admin;

      if (admin) {
        isValid = await verifyPassword(password, admin.passwordHash);
      } else if (
        email.toLowerCase().trim() === env.ADMIN_EMAIL.toLowerCase().trim() &&
        password === env.ADMIN_PASSWORD
      ) {
        // Fallback root admin credentials
        isValid = true;
      }

      if (!isValid) {
        res.status(401).json({ success: false, error: "Invalid credentials" });
        return;
      }

      const userId = userObj?.id || "root-admin-id";
      const token = await createAdminJwt({
        userId,
        email: email.toLowerCase().trim(),
        role: userObj?.role || "admin",
      });

      // Update last login timestamp
      if (userObj?.id) {
        safeWaitUntil(
          arunDb
            .update(schema.adminUsers)
            .set({ lastLoginAt: new Date() })
            .where(eq(schema.adminUsers.id, userObj.id))
        );
      }

      await logAudit(userId, "ADMIN_LOGIN", "admin_users", userId, { email }, req.ip);

      res.cookie(ARUN_ADMIN_COOKIE, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 86400 * 1000,
        path: "/",
      });

      res.json({
        success: true,
        token,
        user: {
          id: userId,
          email,
          role: userObj?.role || "admin",
          name: userObj?.name || "Admin",
        },
      });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async me(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    if (!admin) {
      res.status(401).json({ success: false, error: "Unauthorized" });
      return;
    }

    res.json({ success: true, user: admin });
  },

  async logout(req: Request, res: Response) {
    res.clearCookie(ARUN_ADMIN_COOKIE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    res.json({ success: true, message: "Logged out successfully" });
  },

  // ─── 4. Admin CMS Operations ──────────────────────────────
  async getAdminProjects(req: Request, res: Response) {
    const rows = await arunDb.select().from(schema.projects).orderBy(schema.projects.sortOrder);
    res.json({ success: true, projects: rows });
  },

  async createAdminProject(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    const [created] = await arunDb.insert(schema.projects).values(req.body).returning();
    await logAudit(admin?.userId, "CREATE_PROJECT", "projects", created.id, { title: created.title }, req.ip);
    triggerClientRevalidation();
    res.status(201).json({ success: true, project: created });
  },

  async updateAdminProject(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    const [updated] = await arunDb
      .update(schema.projects)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(schema.projects.id, req.params.id))
      .returning();
    await logAudit(admin?.userId, "UPDATE_PROJECT", "projects", req.params.id, req.body, req.ip);
    triggerClientRevalidation();
    res.json({ success: true, project: updated });
  },

  async deleteAdminProject(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    await arunDb.delete(schema.projects).where(eq(schema.projects.id, req.params.id));
    await logAudit(admin?.userId, "DELETE_PROJECT", "projects", req.params.id, {}, req.ip);
    triggerClientRevalidation();
    res.json({ success: true, message: "Project deleted" });
  },

  async presignMedia(req: Request, res: Response) {
    try {
      const auth = getArunImageKitAuth();
      const filename = String(req.body?.filename || `upload-${Date.now()}`);
      const folder = String(req.body?.folder || "general").replace(/^\/+|\/+$/g, "");
      const key = `${folder}/${filename}`;
      const endpoint = auth.urlEndpoint.replace(/\/$/, "");
      res.json({
        success: true,
        provider: "imagekit",
        ...auth,
        uploadUrl: auth.uploadUrl || "https://upload.imagekit.io/api/v1/files/upload",
        publicUrl: endpoint ? `${endpoint}/${key}` : key,
        key,
      });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async registerMedia(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    const [media] = await arunDb
      .insert(schema.mediaAssets)
      .values({ ...req.body, uploadedBy: admin?.userId || null })
      .returning();
    await logAudit(admin?.userId, "UPLOAD_MEDIA", "media_assets", media.id, { filename: media.filename }, req.ip);
    res.status(201).json({ success: true, media });
  },

  async getAuditLogs(req: Request, res: Response) {
    try {
      const result = await paginatedQuery(schema.auditLog, desc(schema.auditLog.createdAt), req);
      res.json({ success: true, ...result, logs: result.items });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async getHealth(req: Request, res: Response) {
    const { checkArunHealth } = await import("../services/health.service.js");
    const health = await checkArunHealth();
    res.status(health.status === "ok" ? 200 : 200).json({ success: true, ...health });
  },
};
