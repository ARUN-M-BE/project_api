/**
 * Production Fallback Data for Arun M's Portfolio
 * Returned with header X-Data-Source: fallback when database is offline or unseeded
 */

export const fallbackProfile = {
  id: "profile-arun-m",
  fullName: "Arun M",
  title: "Senior Full-Stack Architect & 3D Creative Engineer",
  subtitle: "Designing resilient distributed cloud engines, type-safe architectures, and futuristic 3D web experiences.",
  bio: "Accomplished full-stack architect with a deep focus on distributed database systems, high-performance web applications, and immersive WebGL environments.",
  shortBio: "Senior Architect & Creative Technologist crafting next-generation digital platforms.",
  email: "arun@arun-m.in",
  phone: "+91 98765 43210",
  location: "Bangalore, India",
  website: "https://arun-m.in",
  avatar: "/avatar.png",
  heroImage: "/hero.jpg",
  resumeUrl: "#",
  yearsOfExperience: 8,
  projectsCompleted: 35,
  happyClients: 24,
  availability: "AVAILABLE FOR ARCHITECTURAL ADVISORY & CONTRACTS",
  status: "published",
  metadata: {},
};

export const fallbackProjects = [
  {
    id: "proj-nexus-neural-cloud",
    title: "Nexus Neural Cloud Engine",
    slug: "nexus-neural-cloud",
    shortDescription: "Distributed microservices platform handling 100k+ events/sec with sub-50ms latency.",
    description: "Architected a zero-trust event streaming engine utilizing PostgreSQL, Redis cache layers, and Dockerized microservices.",
    techStack: ["Next.js 16", "TypeScript", "PostgreSQL", "Docker", "Redis", "Kafka"],
    category: "Cloud Infrastructure",
    client: "FinTech Enterprise",
    isFeatured: true,
    sortOrder: 1,
    status: "published",
    liveUrl: "https://arun-m.in",
    githubUrl: "https://github.com/arun-m",
    thumbnail: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80",
    images: ["https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80"],
  },
  {
    id: "proj-aura-3d-universe",
    title: "Aura 3D Spatial Universe",
    slug: "aura-3d-universe",
    shortDescription: "Hardware-accelerated WebGL digital twin with dynamic physics and volumetric lighting.",
    description: "Built an interactive 3D spatial interface using React Three Fiber, GLTF pipelines, and custom GLSL vertex shaders.",
    techStack: ["Three.js", "React Three Fiber", "GLSL Shaders", "Tailwind CSS", "TypeScript"],
    category: "3D & Creative Web",
    client: "Spatial Studios",
    isFeatured: true,
    sortOrder: 2,
    status: "published",
    liveUrl: "https://arun-m.in",
    githubUrl: "https://github.com/arun-m",
    thumbnail: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80",
    images: ["https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80"],
  },
];

export const fallbackSkillCategories = [
  {
    id: "cat-cloud-distributed",
    name: "Cloud & Distributed Systems",
    slug: "cloud-distributed",
    icon: "Cloud",
    color: "#3b82f6",
    sortOrder: 1,
  },
  {
    id: "cat-frontend-3d",
    name: "Frontend & 3D WebGL",
    slug: "frontend-3d",
    icon: "Boxes",
    color: "#8b5cf6",
    sortOrder: 2,
  },
];

export const fallbackSkills = [
  {
    id: "skill-typescript",
    name: "TypeScript (Strict / AST)",
    slug: "typescript",
    level: 95,
    isFeatured: true,
    sortOrder: 1,
  },
  {
    id: "skill-postgresql",
    name: "PostgreSQL & Distributed DBs",
    slug: "postgresql",
    level: 92,
    isFeatured: true,
    sortOrder: 2,
  },
  {
    id: "skill-threejs",
    name: "Three.js / React Three Fiber",
    slug: "threejs",
    level: 88,
    isFeatured: true,
    sortOrder: 3,
  },
];

export const fallbackNavigation = [
  { id: "nav-about", label: "About", href: "#about", sortOrder: 1, isActive: true },
  { id: "nav-projects", label: "Projects", href: "#projects", sortOrder: 2, isActive: true },
  { id: "nav-skills", label: "Skills", href: "#skills", sortOrder: 3, isActive: true },
  { id: "nav-experience", label: "Experience", href: "#experience", sortOrder: 4, isActive: true },
  { id: "nav-contact", label: "Contact", href: "#contact", sortOrder: 5, isActive: true },
];

export const fallbackWebsiteSections = [
  { id: "sec-hero", sectionKey: "hero", title: "Hero Universe", status: "published", sortOrder: 1 },
  { id: "sec-projects", sectionKey: "projects", title: "Featured Works", status: "published", sortOrder: 2 },
  { id: "sec-skills", sectionKey: "skills", title: "Skills Constellation", status: "published", sortOrder: 3 },
  { id: "sec-contact", sectionKey: "contact", title: "Contact Nexus", status: "published", sortOrder: 4 },
];

export const fallbackSocialLinks = [
  { id: "soc-gh", platform: "GitHub", url: "https://github.com/arun-m", label: "GitHub", isActive: true },
  { id: "soc-li", platform: "LinkedIn", url: "https://linkedin.com/in/arun-m", label: "LinkedIn", isActive: true },
  { id: "soc-tw", platform: "Twitter / X", url: "https://x.com/arun_m", label: "X", isActive: true },
];

export const fallbackSiteSettings = {
  theme: "current",
  palette: "midnight-aurora",
  siteTitle: "Arun M — Next-Gen 3D Developer Portfolio & Enterprise Headless CMS",
  contactEmail: "arun@arun-m.in",
  retentionDays: 90,
};
