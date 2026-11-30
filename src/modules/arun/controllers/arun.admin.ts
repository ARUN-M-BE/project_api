import type { Request, Response } from "express";
import { eq, desc, sql } from "drizzle-orm";
import { arunDb } from "../db/client.js";
import * as schema from "../db/schema.js";
import type { AuthenticatedArunRequest } from "../auth/jwt.js";
import { getArunEnv } from "../../../config/arun-env.js";
import { fetchWithTimeout } from "../../../lib/http.js";
import {
  createCrudHandlers,
  handleReorder,
  logAudit,
  paginatedQuery,
  triggerClientRevalidation,
} from "./arun.crud.js";

/** Compute aggregated page view metrics from `page_views` (shared by analytics & dashboard). */
export async function computePageViewAnalytics() {
  const rows = await arunDb
    .select()
    .from(schema.pageViews)
    .orderBy(desc(schema.pageViews.createdAt))
    .limit(5000);

  const todayKey = new Date().toISOString().slice(0, 10);
  const visitors = new Set<string>();
  const countryCounts = new Map<string, { country: string; code: string | null; count: number }>();
  const pathCounts = new Map<string, number>();
  const dailyCounts = new Map<string, number>();
  let today = 0;

  for (const row of rows) {
    const day = row.createdAt ? new Date(row.createdAt).toISOString().slice(0, 10) : todayKey;
    if (day === todayKey) today++;
    if (row.visitorHash) visitors.add(row.visitorHash);

    const country = row.countryName || row.countryCode || "Unknown";
    const existingCountry = countryCounts.get(country);
    if (existingCountry) {
      existingCountry.count++;
    } else {
      countryCounts.set(country, { country, code: row.countryCode || null, count: 1 });
    }

    pathCounts.set(row.path, (pathCounts.get(row.path) ?? 0) + 1);
    dailyCounts.set(day, (dailyCounts.get(day) ?? 0) + 1);
  }

  const topCountries = [...countryCounts.values()].sort((a, b) => b.count - a.count).slice(0, 10);
  const topPaths = [...pathCounts.entries()]
    .map(([path, count]) => ({ path, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  const daily = [...dailyCounts.entries()]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-30);

  return {
    total: rows.length,
    today,
    uniqueVisitors: visitors.size,
    topCountry: topCountries[0]?.country ?? null,
    topCountries,
    topPaths,
    daily,
  };
}

/** Upsert a key/value entry in `site_settings`. */
async function upsertSetting(key: string, value: unknown, group = "design", label?: string) {
  const [existing] = await arunDb.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, key)).limit(1);
  if (existing) {
    const [updated] = await arunDb
      .update(schema.siteSettings)
      .set({ value, group, updatedAt: new Date() })
      .where(eq(schema.siteSettings.key, key))
      .returning();
    return updated;
  }
  const [inserted] = await arunDb
    .insert(schema.siteSettings)
    .values({ key, value, group, label: label || key })
    .returning();
  return inserted;
}

async function getSettingValue<T = unknown>(key: string): Promise<T | null> {
  const [row] = await arunDb.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, key)).limit(1);
  return (row?.value as T) ?? null;
}

export const projectCrud = createCrudHandlers({
  table: schema.projects,
  entity: "projects",
  singularKey: "project",
  orderBy: schema.projects.sortOrder,
});

export const skillCategoryCrud = createCrudHandlers({
  table: schema.skillCategories,
  entity: "skill_categories",
  singularKey: "category",
  orderBy: schema.skillCategories.sortOrder,
});

export const skillCrud = createCrudHandlers({
  table: schema.skills,
  entity: "skills",
  singularKey: "skill",
  orderBy: schema.skills.sortOrder,
});

export const experienceCrud = createCrudHandlers({
  table: schema.experience,
  entity: "experience",
  singularKey: "experience",
  orderBy: schema.experience.sortOrder,
});

export const educationCrud = createCrudHandlers({
  table: schema.education,
  entity: "education",
  singularKey: "education",
  orderBy: schema.education.sortOrder,
});

export const certificationCrud = createCrudHandlers({
  table: schema.certifications,
  entity: "certifications",
  singularKey: "certification",
  orderBy: schema.certifications.sortOrder,
});

export const serviceCrud = createCrudHandlers({
  table: schema.services,
  entity: "services",
  singularKey: "service",
  orderBy: schema.services.sortOrder,
});

export const testimonialCrud = createCrudHandlers({
  table: schema.testimonials,
  entity: "testimonials",
  singularKey: "testimonial",
  orderBy: schema.testimonials.sortOrder,
});

export const socialLinkCrud = createCrudHandlers({
  table: schema.socialLinks,
  entity: "social_links",
  singularKey: "socialLink",
  orderBy: schema.socialLinks.sortOrder,
});

export const navigationCrud = createCrudHandlers({
  table: schema.navigation,
  entity: "navigation",
  singularKey: "navigationItem",
  orderBy: schema.navigation.sortOrder,
});

export const sectionCrud = createCrudHandlers({
  table: schema.websiteSections,
  entity: "website_sections",
  singularKey: "section",
  orderBy: schema.websiteSections.sortOrder,
});

export const ArunAdminController = {
  // ─── Dashboard Summary ────────────────────────────────────
  async getDashboard(req: Request, res: Response) {
    try {
      const [
        projectRows,
        skillCountRows,
        expCountRows,
        eduCountRows,
        certCountRows,
        unreadMsgRows,
        testimonialCountRows,
        serviceCountRows,
        sectionRows,
        analytics,
      ] = await Promise.all([
        arunDb.select({ status: schema.projects.status }).from(schema.projects),
        arunDb.select({ count: sql<number>`count(*)::int` }).from(schema.skills),
        arunDb.select({ count: sql<number>`count(*)::int` }).from(schema.experience),
        arunDb.select({ count: sql<number>`count(*)::int` }).from(schema.education),
        arunDb.select({ count: sql<number>`count(*)::int` }).from(schema.certifications),
        arunDb
          .select({ count: sql<number>`count(*)::int` })
          .from(schema.contactMessages)
          .where(eq(schema.contactMessages.messageStatus, "unread")),
        arunDb.select({ count: sql<number>`count(*)::int` }).from(schema.testimonials),
        arunDb.select({ count: sql<number>`count(*)::int` }).from(schema.services),
        arunDb.select({ status: schema.websiteSections.status }).from(schema.websiteSections),
        computePageViewAnalytics(),
      ]);

      const publishedProjects = projectRows.filter((p) => p.status === "published").length;
      const draftProjects = projectRows.filter((p) => p.status === "draft").length;
      const publishedSections = sectionRows.filter((s) => s.status === "published").length;
      const draftSections = sectionRows.filter((s) => s.status === "draft").length;
      const unpublishedSections = sectionRows.filter((s) => s.status === "unpublished").length;

      res.json({
        success: true,
        projects: projectRows.length,
        publishedProjects,
        draftProjects,
        skills: skillCountRows[0]?.count ?? 0,
        experience: expCountRows[0]?.count ?? 0,
        education: eduCountRows[0]?.count ?? 0,
        certifications: certCountRows[0]?.count ?? 0,
        unreadMessages: unreadMsgRows[0]?.count ?? 0,
        testimonials: testimonialCountRows[0]?.count ?? 0,
        services: serviceCountRows[0]?.count ?? 0,
        views: analytics.total,
        viewsToday: analytics.today,
        uniqueVisitors: analytics.uniqueVisitors,
        topCountry: analytics.topCountry,
        topCountries: analytics.topCountries,
        topPages: analytics.topPaths,
        dailyViews: analytics.daily,
        sections: sectionRows.length,
        publishedSections,
        draftSections,
        unpublishedSections,
      });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  // ─── Profile ──────────────────────────────────────────────
  async getProfile(req: Request, res: Response) {
    try {
      const [row] = await arunDb.select().from(schema.profile).limit(1);
      res.json({ success: true, profile: row || null });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async updateProfile(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const [existing] = await arunDb.select().from(schema.profile).limit(1);
      const result = existing
        ? (
            await arunDb
              .update(schema.profile)
              .set({ ...req.body, updatedAt: new Date() })
              .where(eq(schema.profile.id, existing.id))
              .returning()
          )[0]
        : (await arunDb.insert(schema.profile).values(req.body).returning())[0];

      await logAudit(admin?.userId, "UPDATE_PROFILE", "profile", result?.id, req.body, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, profile: result });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  // ─── Messages ─────────────────────────────────────────────
  async getMessages(req: Request, res: Response) {
    try {
      const result = await paginatedQuery(schema.contactMessages, desc(schema.contactMessages.createdAt), req);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async updateMessage(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const updates: Record<string, unknown> = { ...req.body };
      if (req.body.messageStatus === "replied" && !updates.repliedAt) {
        updates.repliedAt = new Date();
      }
      const [updated] = await arunDb
        .update(schema.contactMessages)
        .set(updates)
        .where(eq(schema.contactMessages.id, req.params.id))
        .returning();
      if (!updated) {
        res.status(404).json({ success: false, error: "Message not found" });
        return;
      }
      await logAudit(admin?.userId, "UPDATE_MESSAGE", "contact_messages", req.params.id, updates, req.ip);
      res.json({ success: true, message: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  async deleteMessage(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      await arunDb.delete(schema.contactMessages).where(eq(schema.contactMessages.id, req.params.id));
      await logAudit(admin?.userId, "DELETE_MESSAGE", "contact_messages", req.params.id, {}, req.ip);
      res.json({ success: true, message: "Message deleted" });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  // ─── Reorder Helpers ──────────────────────────────────────
  reorderSocialLinks: (req: Request, res: Response) => handleReorder(schema.socialLinks, "social_links", req, res),
  reorderNavigation: (req: Request, res: Response) => handleReorder(schema.navigation, "navigation", req, res),
  reorderSections: (req: Request, res: Response) => handleReorder(schema.websiteSections, "website_sections", req, res),

  // ─── Sections Extra Actions ───────────────────────────────
  async duplicateSection(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const [source] = await arunDb
        .select()
        .from(schema.websiteSections)
        .where(eq(schema.websiteSections.id, req.params.id))
        .limit(1);
      if (!source) {
        res.status(404).json({ success: false, error: "Section not found" });
        return;
      }
      const [copy] = await arunDb
        .insert(schema.websiteSections)
        .values({
          sectionKey: `${source.sectionKey}-copy-${Date.now().toString(36)}`,
          title: `${source.title} (Copy)`,
          subtitle: source.subtitle,
          badge: source.badge,
          description: source.description,
          content: source.content,
          componentType: source.componentType,
          sortOrder: source.sortOrder + 1,
          status: "draft",
          styles: source.styles,
          metadata: source.metadata,
        })
        .returning();

      await logAudit(admin?.userId, "DUPLICATE_SECTION", "website_sections", copy.id, { sourceId: source.id }, req.ip);
      triggerClientRevalidation();
      res.status(201).json({ success: true, section: copy, item: copy });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  async updateSectionStatus(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    const { status } = req.body;
    if (!["draft", "published", "unpublished"].includes(status)) {
      res.status(400).json({ success: false, error: "Invalid status" });
      return;
    }
    try {
      const [updated] = await arunDb
        .update(schema.websiteSections)
        .set({ status, updatedAt: new Date() })
        .where(eq(schema.websiteSections.id, req.params.id))
        .returning();
      if (!updated) {
        res.status(404).json({ success: false, error: "Section not found" });
        return;
      }
      await logAudit(admin?.userId, "UPDATE_SECTION_STATUS", "website_sections", req.params.id, { status }, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, section: updated, item: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  // ─── Settings & Theme ─────────────────────────────────────
  async getSettings(req: Request, res: Response) {
    try {
      const rows = await arunDb.select().from(schema.siteSettings);
      const settings = rows.reduce<Record<string, unknown>>((acc, row) => {
        acc[row.key] = row.value;
        return acc;
      }, {});
      res.json({ success: true, settings, items: rows });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async updateSettings(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const entries = Object.entries(req.body || {});
      await Promise.all(entries.map(([k, v]) => upsertSetting(k, v, "general")));
      await logAudit(admin?.userId, "UPDATE_SETTINGS", "site_settings", undefined, { keys: Object.keys(req.body || {}) }, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, updated: entries.length });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  async updateTheme(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const saved = await upsertSetting("theme", req.body, "theme", "Site Theme");
      await logAudit(admin?.userId, "UPDATE_THEME", "site_settings", saved?.id, req.body, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, theme: saved?.value });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  // ─── Design Studio ────────────────────────────────────────
  async updateDesignDraft(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const saved = await upsertSetting("design_draft", req.body, "design");
      await logAudit(admin?.userId, "UPDATE_DESIGN_DRAFT", "site_settings", saved?.id, req.body, req.ip);
      res.json({ success: true, draft: saved?.value });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  async resetDesignDraft(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const published = (await getSettingValue("design_published")) ?? {};
      const saved = await upsertSetting("design_draft", published, "design");
      await logAudit(admin?.userId, "RESET_DESIGN_DRAFT", "site_settings", saved?.id, {}, req.ip);
      res.json({ success: true, draft: saved?.value });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async selectDesign(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const saved = await upsertSetting("design_selected", req.body, "design");
      await logAudit(admin?.userId, "SELECT_DESIGN", "site_settings", saved?.id, req.body, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, selected: saved?.value });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  async publishDesign(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const prevPublished = await getSettingValue("design_published");
      if (prevPublished) {
        await upsertSetting("design_previous", prevPublished, "design");
      }
      const draft = (await getSettingValue("design_draft")) ?? req.body ?? {};
      const saved = await upsertSetting("design_published", draft, "design");
      await logAudit(admin?.userId, "PUBLISH_DESIGN", "site_settings", saved?.id, {}, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, published: saved?.value });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async rollbackDesign(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const prev = await getSettingValue("design_previous");
      if (!prev) {
        res.status(404).json({ success: false, error: "No previous published design to roll back to" });
        return;
      }
      const saved = await upsertSetting("design_published", prev, "design");
      await upsertSetting("design_draft", prev, "design");
      await logAudit(admin?.userId, "ROLLBACK_DESIGN", "site_settings", saved?.id, {}, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, published: saved?.value });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async updateDesignPalette(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const saved = await upsertSetting("design_palette", req.body, "design");
      await logAudit(admin?.userId, "UPDATE_DESIGN_PALETTE", "site_settings", saved?.id, req.body, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, palette: saved?.value });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  async updateDesignPalettePicker(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const saved = await upsertSetting("design_palette_picker", req.body, "design");
      await logAudit(admin?.userId, "UPDATE_DESIGN_PALETTE_PICKER", "site_settings", saved?.id, req.body, req.ip);
      res.json({ success: true, palettePicker: saved?.value });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  async toggleDesignViewer(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const saved = await upsertSetting("design_viewer", req.body, "design");
      await logAudit(admin?.userId, "TOGGLE_DESIGN_VIEWER", "site_settings", saved?.id, req.body, req.ip);
      res.json({ success: true, viewer: saved?.value });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  // ─── SEO Metadata ─────────────────────────────────────────
  async getSeo(req: Request, res: Response) {
    try {
      const result = await paginatedQuery(schema.seoMetadata, schema.seoMetadata.page, req);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async updateSeo(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    const page = String(req.body?.page || "home");
    try {
      const [existing] = await arunDb.select().from(schema.seoMetadata).where(eq(schema.seoMetadata.page, page)).limit(1);
      const record = existing
        ? (
            await arunDb
              .update(schema.seoMetadata)
              .set({ ...req.body, page, updatedAt: new Date() })
              .where(eq(schema.seoMetadata.id, existing.id))
              .returning()
          )[0]
        : (await arunDb.insert(schema.seoMetadata).values({ ...req.body, page }).returning())[0];

      await logAudit(admin?.userId, "UPDATE_SEO", "seo_metadata", record?.id, { page }, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, seo: record });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  // ─── Legal Documents ──────────────────────────────────────
  async getLegal(req: Request, res: Response) {
    try {
      const result = await paginatedQuery(schema.legalDocuments, desc(schema.legalDocuments.updatedAt), req);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async createLegal(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const [created] = await arunDb.insert(schema.legalDocuments).values(req.body).returning();
      await logAudit(admin?.userId, "CREATE_LEGAL", "legal_documents", created?.id, { slug: created?.slug }, req.ip);
      triggerClientRevalidation();
      res.status(201).json({ success: true, document: created, item: created });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  async updateLegal(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      const [existing] = await arunDb
        .select()
        .from(schema.legalDocuments)
        .where(eq(schema.legalDocuments.id, req.params.id))
        .limit(1);
      if (!existing) {
        res.status(404).json({ success: false, error: "Legal document not found" });
        return;
      }

      const [updated] = await arunDb
        .update(schema.legalDocuments)
        .set({ ...req.body, updatedAt: new Date() })
        .where(eq(schema.legalDocuments.id, req.params.id))
        .returning();

      if (req.body.content && req.body.content !== existing.content) {
        await arunDb.insert(schema.legalVersionHistory).values({
          documentId: existing.id,
          version: updated.version,
          content: updated.content,
          changedBy: admin?.userId && /^[0-9a-f-]{36}$/i.test(admin.userId) ? admin.userId : null,
          changeNote: req.body.changeNote || "Updated document",
        });
      }

      await logAudit(admin?.userId, "UPDATE_LEGAL", "legal_documents", req.params.id, { slug: updated.slug }, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, document: updated, item: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  async deleteLegal(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      await arunDb.delete(schema.legalDocuments).where(eq(schema.legalDocuments.id, req.params.id));
      await logAudit(admin?.userId, "DELETE_LEGAL", "legal_documents", req.params.id, {}, req.ip);
      triggerClientRevalidation();
      res.json({ success: true, message: "Legal document deleted" });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  // ─── Media Assets ─────────────────────────────────────────
  async getMedia(req: Request, res: Response) {
    try {
      const result = await paginatedQuery(schema.mediaAssets, desc(schema.mediaAssets.createdAt), req);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: (err as Error).message });
    }
  },

  async deleteMedia(req: Request, res: Response) {
    const admin = (req as AuthenticatedArunRequest).adminUser;
    try {
      await arunDb.delete(schema.mediaAssets).where(eq(schema.mediaAssets.id, req.params.id));
      await logAudit(admin?.userId, "DELETE_MEDIA", "media_assets", req.params.id, {}, req.ip);
      res.json({ success: true, message: "Media asset deleted" });
    } catch (err) {
      res.status(400).json({ success: false, error: (err as Error).message });
    }
  },

  // ─── Integrations Health ──────────────────────────────────
  async getResendHealth(req: Request, res: Response) {
    const env = getArunEnv();
    res.json({
      success: true,
      configured: Boolean(env.RESEND_API_KEY),
      fromEmail: env.RESEND_FROM_EMAIL,
      status: env.RESEND_API_KEY ? "ok" : "unconfigured",
    });
  },

  async getUpstashHealth(req: Request, res: Response) {
    const env = getArunEnv();
    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
      res.json({ success: true, configured: false, status: "unconfigured" });
      return;
    }
    try {
      const response = await fetchWithTimeout(`${env.UPSTASH_REDIS_REST_URL}/ping`, {
        headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` },
        timeoutMs: 3000,
      });
      res.json({ success: true, configured: true, status: response.ok ? "ok" : "degraded" });
    } catch (err) {
      res.json({ success: true, configured: true, status: "degraded", error: (err as Error).message });
    }
  },
};
