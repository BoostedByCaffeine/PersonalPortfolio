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
  | 'phpmysql';

export interface SkillItem {
  id: string;
  label: string;
  iconKey: SkillIconKey;
  category: 'Web Foundations' | 'Styling' | 'Design' | 'Frameworks & 3D' | 'Backend';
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
  degreeShort: 'BSIT Student',
  university: 'Central Bicol State University of Agriculture – Sipocot',
  universityShort: 'CBSUA–Sipocot',
  role: 'BSIT Student · UI/UX Designer & Hobbyist Developer',
  bio: '21-year-old Bachelor of Science in Information Technology student at Central Bicol State University of Agriculture – Sipocot (CBSUA–Sipocot) and hobbyist developer who loves to design and create—building full-stack web systems and interactive 3D web experiences.',
  email: '2nioqty@gmail.com',
  githubUsername: 'boostedbycaffeine',
  portraitSrc: '/assets/aistudio/anton3d_f11190e6.jpg',
  portraitNoEyesSrc: '/assets/aistudio/anton3dnoeyes_e29dd453.jpg',
  portraitWackyNoEyesSrc: '/assets/aistudio/anton3dwackynoeyes_7dae0735.jpg',
  portraitAlt:
    'Low-poly 3D avatar portrait of Dominique Anton E. Valois, BSIT student at CBSUA–Sipocot and hobbyist developer',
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
    label: 'WebGL2',
    iconKey: 'webgl2',
    category: 'Frameworks & 3D',
  },
  {
    id: 'phpmysql',
    label: 'PHP/MySQL',
    iconKey: 'phpmysql',
    category: 'Backend',
  },
] as const;
