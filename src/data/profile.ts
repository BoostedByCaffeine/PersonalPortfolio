export type SkillIconKey =
  | 'html'
  | 'css'
  | 'javascript'
  | 'bootstrap'
  | 'tailwind'
  | 'figma'
  | 'uiux'
  | 'nextjs'
  | 'threejs'
  | 'webgl2'
  | 'phpmysql'
  | 'supabase';

export interface SkillItem {
  id: string;
  label: string;
  iconKey: SkillIconKey;
  category: 'Web Foundations' | 'Styling' | 'Design' | 'Frameworks & 3D' | 'Backend';
}

export type ToolIconKey =
  | 'figma'
  | 'google-ai-studio'
  | 'antigravity'
  | 'vscode'
  | 'vercel'
  | 'hostinger';

export interface ToolItem {
  id: string;
  label: string;
  iconKey: ToolIconKey;
  role: string;
}

export interface ContactLinkItem {
  id: 'github' | 'facebook' | 'instagram';
  label: string;
  handle: string;
  href: string;
}

export const PROFILE = {
  fullName: 'Dominique Anton E. Valois',
  shortName: 'Anton Valois',
  age: 21,
  degree: 'Bachelor of Science in Information Technology',
  degreeShort: '4th-Year BSIT',
  university: 'Central Bicol State University of Agriculture – Sipocot',
  universityShort: 'CBSUA–Sipocot',
  role: '4th-Year BSIT · UI/UX & Systems Designer · Agentic Builder',
  bio: "21-year-old 4th-year BSIT student at Central Bicol State University of Agriculture – Sipocot, UI/UX designer, and hobbyist agentic builder. I love turning ideas into interactive web systems, prototypes, and 3D Three.js/WebGL2 worlds. I am transparent about how I ship: I don't hand-code from scratch—I design the architecture, interfaces, and user flows, then orchestrate AI coding agents to build, test, and refine them.",
  email: '2nioqty@gmail.com',
  githubUsername: 'boostedbycaffeine',
  portraitSrc: '/assets/aistudio/anton3d_f11190e6.webp',
  portraitNoEyesSrc: '/assets/aistudio/anton3dnoeyes_e29dd453.webp',
  portraitWackyNoEyesSrc: '/assets/aistudio/anton3dwackynoeyes_7dae0735.webp',
  portraitAlt:
    'Low-poly 3D avatar portrait of Dominique Anton E. Valois, 4th-year BSIT student at CBSUA–Sipocot, UI/UX designer, and agentic builder',
} as const;

export const CONTACT_LINKS: readonly ContactLinkItem[] = [
  {
    id: 'github',
    label: 'GitHub',
    handle: 'BoostedByCaffeine',
    href: 'https://github.com/BoostedByCaffeine',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    handle: 'Anton Ecalner',
    href: 'https://www.facebook.com/search/top?q=Anton%20Ecalner',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@tonionringz',
    href: 'https://www.instagram.com/tonionringz/',
  },
] as const;

export const SKILL_ITEMS: readonly SkillItem[] = [
  { id: 'html', label: 'HTML', iconKey: 'html', category: 'Web Foundations' },
  { id: 'css', label: 'CSS', iconKey: 'css', category: 'Web Foundations' },
  {
    id: 'javascript',
    label: 'JavaScript',
    iconKey: 'javascript',
    category: 'Web Foundations',
  },
  {
    id: 'bootstrap',
    label: 'Bootstrap 5',
    iconKey: 'bootstrap',
    category: 'Styling',
  },
  {
    id: 'tailwind',
    label: 'Tailwind CSS',
    iconKey: 'tailwind',
    category: 'Styling',
  },
  { id: 'figma', label: 'Figma', iconKey: 'figma', category: 'Design' },
  {
    id: 'uiux',
    label: 'UI/UX Systems',
    iconKey: 'uiux',
    category: 'Design',
  },
  {
    id: 'nextjs',
    label: 'Next.js',
    iconKey: 'nextjs',
    category: 'Frameworks & 3D',
  },
  {
    id: 'threejs',
    label: 'Three.js',
    iconKey: 'threejs',
    category: 'Frameworks & 3D',
  },
  {
    id: 'webgl2',
    label: 'WebGL2 / WebGPU Exploration',
    iconKey: 'webgl2',
    category: 'Frameworks & 3D',
  },
  {
    id: 'phpmysql',
    label: 'PHP/MySQL',
    iconKey: 'phpmysql',
    category: 'Backend',
  },
  {
    id: 'supabase',
    label: 'Supabase',
    iconKey: 'supabase',
    category: 'Backend',
  },
] as const;

export const TOOL_ITEMS: readonly ToolItem[] = [
  {
    id: 'tool-figma',
    label: 'Figma',
    iconKey: 'figma',
    role: 'UI/UX & Systems Design',
  },
  {
    id: 'tool-google-ai-studio',
    label: 'Google AI Studio',
    iconKey: 'google-ai-studio',
    role: 'Agentic Prototyping & 3D',
  },
  {
    id: 'tool-antigravity',
    label: 'Antigravity',
    iconKey: 'antigravity',
    role: 'Agentic Orchestration',
  },
  {
    id: 'tool-vscode',
    label: 'VS Code',
    iconKey: 'vscode',
    role: 'Architecture & QA Review',
  },
  {
    id: 'tool-vercel',
    label: 'Vercel',
    iconKey: 'vercel',
    role: 'Edge Hosting & CI/CD',
  },
  {
    id: 'tool-hostinger',
    label: 'Hostinger',
    iconKey: 'hostinger',
    role: 'Web Hosting & Domains',
  },
] as const;

