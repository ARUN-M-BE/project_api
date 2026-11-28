import { arunDb } from "./client.js";
import * as schema from "./schema.js";
import { hashPassword } from "../auth/jwt.js";
import { getArunEnv } from "../../../config/arun-env.js";
import {
  fallbackProfile,
  fallbackProjects,
  fallbackSkillCategories,
  fallbackSkills,
  fallbackNavigation,
  fallbackWebsiteSections,
  fallbackSocialLinks,
  fallbackSiteSettings,
} from "./fallback-data.js";

export async function seedDatabase() {
  const env = getArunEnv();
  console.log("[Seed] Starting database seed for Arun CMS...");

  // 1. Seed Root Admin User
  const passwordHash = await hashPassword(env.ADMIN_PASSWORD);
  await arunDb
    .insert(schema.adminUsers)
    .values({
      email: env.ADMIN_EMAIL.toLowerCase(),
      passwordHash,
      name: "Arun M (Platform Administrator)",
      role: "superadmin",
      isActive: true,
    })
    .onConflictDoNothing();
  console.log(`[Seed] Admin user seeded: ${env.ADMIN_EMAIL}`);

  // 2. Seed Profile
  await arunDb
    .insert(schema.profile)
    .values({
      fullName: fallbackProfile.fullName,
      title: fallbackProfile.title,
      subtitle: fallbackProfile.subtitle,
      bio: fallbackProfile.bio,
      shortBio: fallbackProfile.shortBio,
      email: fallbackProfile.email,
      phone: fallbackProfile.phone,
      location: fallbackProfile.location,
      website: fallbackProfile.website,
      avatar: fallbackProfile.avatar,
      heroImage: fallbackProfile.heroImage,
      resumeUrl: fallbackProfile.resumeUrl,
      yearsOfExperience: fallbackProfile.yearsOfExperience,
      projectsCompleted: fallbackProfile.projectsCompleted,
      happyClients: fallbackProfile.happyClients,
      availability: fallbackProfile.availability,
      status: "published",
    })
    .onConflictDoNothing();
  console.log("[Seed] Profile seeded");

  // 3. Seed Projects
  for (const proj of fallbackProjects) {
    await arunDb
      .insert(schema.projects)
      .values({
        title: proj.title,
        slug: proj.slug,
        shortDescription: proj.shortDescription,
        description: proj.description,
        techStack: proj.techStack,
        category: proj.category,
        client: proj.client,
        isFeatured: proj.isFeatured,
        sortOrder: proj.sortOrder,
        status: proj.status as "published",
        liveUrl: proj.liveUrl,
        githubUrl: proj.githubUrl,
        thumbnail: proj.thumbnail,
        images: proj.images,
      })
      .onConflictDoNothing();
  }
  console.log("[Seed] Projects seeded");

  // 4. Seed Navigation, Sections, Social Links
  for (const nav of fallbackNavigation) {
    await arunDb.insert(schema.navigation).values(nav).onConflictDoNothing();
  }
  for (const sec of fallbackWebsiteSections) {
    await arunDb
      .insert(schema.websiteSections)
      .values({
        sectionKey: sec.sectionKey,
        title: sec.title,
        sortOrder: sec.sortOrder,
        status: sec.status as "published",
      })
      .onConflictDoNothing();
  }
  for (const soc of fallbackSocialLinks) {
    await arunDb.insert(schema.socialLinks).values(soc).onConflictDoNothing();
  }

  // 5. Seed Site Settings
  for (const [key, value] of Object.entries(fallbackSiteSettings)) {
    await arunDb
      .insert(schema.siteSettings)
      .values({
        key,
        value: typeof value === "object" ? value : { val: value },
        group: "general",
        label: key,
      })
      .onConflictDoNothing();
  }

  console.log("[Seed] Seed completed successfully!");
}

if (process.argv[1]?.includes("seed.ts")) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Seed] Error:", err);
      process.exit(1);
    });
}
