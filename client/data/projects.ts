export type Project = {
  slug: string;
  title: string;
  tagline: string;
  problem: string;
  features: string[];
  stack: string[];
  repo: string;
  live?: string;
  stars?: number;
  /** Put files in /public/shots and list paths here, e.g. "/shots/kavachx-1.png" */
  screenshots: string[];
  /** The landmark in the 3D world, shown until there is a real screenshot. */
  scene?: string;
  /** true keeps a project in this file but off the site until its copy is real. */
  hidden?: boolean;
};

const gh = (r: string) => `https://github.com/vinayakpotdar79/${r}`;

const all: Project[] = [
  {
    slug: "kavachx",
    title: "KavachX",
    tagline: "AI-powered full-stack cybersecurity platform.",
    problem:
      "Phishing, deepfakes and scams are getting harder to spot. KavachX puts detection, monitoring and security guidance in one place. Winner, VCET VNPS 2026 (AI/ML track).",
    features: [
      "Real-time phishing detection via Gmail API with live Socket.IO notifications",
      "Deepfake detection across images, videos and voice",
      "AI security chatbot built with LangChain and Groq",
      "Threat analysis, cyber awareness training and YouTube video analysis",
    ],
    stack: ["React", "Node.js", "Express", "Python", "LangChain", "Socket.IO", "Docker"],
    repo: gh("kavachX"),
    live: "https://bitwin-init-india-next.vercel.app",
    stars: 2,
    screenshots: ["/shots/kavachx.jpg"],
  },
  {
    slug: "fixmate",
    title: "FixMate",
    tagline: "Maintenance issue management for educational institutions.",
    problem:
      "Campus maintenance requests get lost in chats and paper. FixMate streamlines reporting, resolution tracking and role-based workflows. Runner-up, VCET VNPS 2025 (Web track).",
    features: [
      "Secure role-based access control for Reporters, Maintainers and Admins",
      "Issue tracking dashboard to monitor and manage maintenance issues",
      "Passport.js authentication",
    ],
    stack: ["React", "Node.js", "Express", "PostgreSQL", "Passport.js"],
    repo: gh("FixMate-college"),
    live: "https://fix-mate-college.vercel.app",
    screenshots: ["/shots/fixmate.jpg"],
  },
  {
    slug: "plant-care-ai",
    title: "Flora",
    tagline: "AI-powered plant care assistant for identification and diagnosis.",
    problem:
      "Plant owners struggle to tell what species they have and what is wrong with them. Flora diagnoses issues from a photo.",
    features: [
      "Plant species identification with AI image recognition",
      "Disease and issue detection with care guidance",
    ],
    stack: ["React", "Express", "MongoDB", "AI/ML APIs"],
    repo: gh("Plant-Care-Assistant-AI"),
    live: "https://plant-care-assistant-ai.vercel.app",
    screenshots: ["/shots/plant-care-ai.jpg"],
  },
  {
    slug: "lablens",
    hidden: true,
    title: "LabLens",
    tagline: "A TypeScript hackathon build (repo: SummerHacks). (draft)",
    problem: "Built during SummerHacks. Replace with the real problem statement. (draft)",
    features: ["TODO: add key features"],
    stack: ["TypeScript"],
    repo: gh("SummerHacks"),
    screenshots: [],
  },
  {
    slug: "kheti-buddy",
    scene: "/world/kheti-buddy.jpg",
    title: "Kheti Buddy",
    tagline: "Smart crop recommendation and price prediction.",
    problem:
      "Farmers need data-backed guidance on what to grow and what it will sell for.",
    features: ["Crop recommendation model", "Crop price prediction", "Web interface"],
    stack: ["Python", "Jupyter", "JavaScript"],
    repo: gh("kheti-buddy"),
    screenshots: [],
  },
  {
    slug: "chitchat",
    scene: "/world/chitchat.jpg",
    title: "ChitChat",
    tagline: "Full-stack real-time chat application.",
    problem: "Live one-to-one messaging with presence, so you can see who is online.",
    features: [
      "Instant messaging with online/offline status tracking",
      "JWT-based authentication",
      "Socket.IO lifecycle management: connections, DM routing, auto-cleanup on logout",
    ],
    stack: ["React", "Node.js", "Express", "MongoDB", "Socket.IO", "Zustand", "JWT", "Tailwind"],
    repo: gh("ChitChat-chat-app"),
    screenshots: [],
  },
];

export const projects = all.filter((p) => !p.hidden);
