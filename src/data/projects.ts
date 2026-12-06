export type ProjectTier = 'major' | 'hobbyist';
export type ProjectAspectRatio = '16:9' | '4:3';
export type ProjectIconType = 'layout-dashboard' | 'box' | 'flower-2' | 'grid-3x3';
export type PlaceholderTone = 'light-gray' | 'mid-gray' | 'soft-gray' | 'dark-graphite';

export interface ProjectItem {
  id: string;
  index: string;
  slug: string;
  title: string;
  tier: ProjectTier;
  clientOrContext: string;
  aspectRatio: ProjectAspectRatio;
  placeholderLabel: string;
  placeholderTone: PlaceholderTone;
  iconType: ProjectIconType;
  tags: string[];
  role: string;
  buildApproach: string;
  stack: string[];
  summary: string;
  problemStatement: string;
  uxDecisions: string[];
  wireframeLabels: string[];
}

export const PROJECTS: ProjectItem[] = [
  {
    id: 'project-bloomhub',
    index: '01',
    slug: 'bloomhub',
    title: 'BloomHub',
    tier: 'major',
    clientOrContext: 'Client Project — Multi-Branch Commerce & Stock System',
    aspectRatio: '16:9',
    placeholderLabel: 'BloomHub UI Preview — 16:9 Placeholder',
    placeholderTone: 'light-gray',
    iconType: 'layout-dashboard',
    tags: ['UI/UX', 'Commerce', 'Multi-Branch'],
    role: 'UI/UX Design, Systems Architecture & QA',
    buildApproach: 'Lead UX & Schema Architecture + Agentic AI-Assisted Implementation',
    stack: ['PHP', 'MySQL', 'JavaScript', 'Bootstrap'],
    summary:
      'Unified point-of-sale, multi-branch inventory reconciliation, and staff audit workflows designed for rapid front-counter operation with zero stock drift across retail locations.',
    problemStatement:
      'Independent multi-branch retail operators frequently lose margin to disconnected spreadsheets, slow checkout handoffs, and delayed stock transfers between storefronts. BloomHub was architected to consolidate branch-level SKUs, cashier POS terminals, and auditable order receipts into one predictable relational interface with minimal training overhead.',
    uxDecisions: [
      'Designed a high-contrast, keyboard-first POS checkout layout that keeps line-item adjustments, tax totals, and payment capture above the fold on 13-inch counter terminals.',
      'Structured branch inventory views around explicit stock-state deltas (on-hand, reserved, in-transit) to eliminate silent double-selling during concurrent transfers.',
      'Standardized immutable order receipt and stock audit drawers so store managers can trace every SKU adjustment back to a timestamp, branch ID, and cashier session.',
    ],
    wireframeLabels: [
      'POS Checkout Flow',
      'Multi-Branch Inventory View',
      'Order Receipt & Stock Audit',
    ],
  },
  {
    id: 'project-klasik-3d',
    index: '02',
    slug: 'klasik-3d',
    title: 'Klasik 3D',
    tier: 'hobbyist',
    clientOrContext: 'Interactive 3D Simulation',
    aspectRatio: '4:3',
    placeholderLabel: 'Klasik 3D Scene — 4:3 Placeholder',
    placeholderTone: 'mid-gray',
    iconType: 'box',
    tags: ['Three.js', 'WebGL2', 'Game UI'],
    role: 'Solo Creative Developer',
    buildApproach: 'Custom 3D Scene Direction & Interactive HUD Prototyping',
    stack: ['Three.js', 'WebGL2', 'HTML5', 'PWA'],
    summary:
      'A real-time WebGL2 spatial simulation pairing stylized procedural geometry with restrained diegetic HUD overlays built for instant browser play.',
    problemStatement:
      'Browser-based 3D simulations often overwhelm the viewport with cluttered debug chrome or drop frames on integrated mobile GPUs. Klasik 3D explores how tight draw-call budgets, damped orbital cameras, and minimal monochrome HUD telemetry can preserve 60fps tactile feel inside a lightweight installable PWA.',
    uxDecisions: [
      'Decoupled the WebGL2 render loop from DOM HUD updates so interactive camera controls remain fluid while simulation readouts refresh at an ergonomic cadence.',
      'Consolidated controls into a compact collapsible edge bar with explicit keyboard and touch parity, keeping over 85% of the viewport unobstructed.',
      'Implemented progressive geometry instancing and adaptive pixel-ratio scaling to maintain crisp silhouettes across desktop and mobile displays.',
    ],
    wireframeLabels: [
      'Spatial Viewport & Camera Rig',
      'Minimal Diegetic HUD States',
      'Mobile Touch Controls Sheet',
    ],
  },
  {
    id: 'project-lilos-garden',
    index: '03',
    slug: 'lilos-garden',
    title: "Lilo's Garden",
    tier: 'hobbyist',
    clientOrContext: 'Interactive Storytelling & Memorial PWA',
    aspectRatio: '4:3',
    placeholderLabel: "Lilo's Garden PWA — 4:3 Placeholder",
    placeholderTone: 'soft-gray',
    iconType: 'flower-2',
    tags: ['HTML5 Canvas', 'Storytelling', 'PWA'],
    role: 'Designer & Creative Developer',
    buildApproach: 'Personal Craft, Motion Design & Micro-UX',
    stack: ['HTML5 Canvas', 'JavaScript', 'PWA', 'Android Widget'],
    summary:
      'An intimate, offline-capable HTML5 Canvas storybook and interactive memorial garden focused on quiet motion choreography and tactile micro-interactions.',
    problemStatement:
      'Digital keepsakes rarely feel personal or enduring when wrapped inside conventional social templates. Lilo’s Garden was crafted as a calm, self-contained PWA that pairs generative botanical canvas scenes with measured typographic chapters and an ambient home-screen companion widget.',
    uxDecisions: [
      'Choreographed gentle spring-damped canvas interactions with full reduced-motion fallbacks so every scene feels peaceful rather than noisy.',
      'Structured narrative milestones as unhurried vertical vignettes with offline asset caching so the experience loads instantaneously anywhere.',
      'Distilled daily companion snapshots into a glanceable Android widget spec that preserves the editorial calm of the primary PWA.',
    ],
    wireframeLabels: [
      'Interactive Canvas Sanctuary',
      'Editorial Memory Timeline',
      'Offline PWA & Widget Layout',
    ],
  },
  {
    id: 'project-aseet',
    index: '04',
    slug: 'aseet',
    title: 'aSEEt',
    tier: 'hobbyist',
    clientOrContext: 'Standalone 3D Asset Pipeline Tool',
    aspectRatio: '4:3',
    placeholderLabel: 'aSEEt 3D Inspector — 4:3 Placeholder',
    placeholderTone: 'dark-graphite',
    iconType: 'grid-3x3',
    tags: ['Three.js', 'Dev Tool', '.glb Pipeline'],
    role: 'Tooling Designer & Developer',
    buildApproach: 'Custom Utility Built for Local 3D Asset Inspection',
    stack: ['Three.js', 'WebGL2', 'JavaScript', '.glb Export'],
    summary:
      'A zero-upload local WebGL2 asset inspector built to audit .glb mesh hierarchy, triangle budgets, UV integrity, and studio lighting before shipping to production.',
    problemStatement:
      'Iterating on real-time 3D web assets often requires bouncing between heavy DCC viewports and production browser builds just to catch inverted normals, bloated textures, or broken pivots. aSEEt provides a single-purpose monochrome studio workbench that inspects local .glb files directly in the browser.',
    uxDecisions: [
      'Placed the 3D studio stage front-and-center with instant wireframe, normal, and clay-material toggles for rapid silhouette and topology verification.',
      'Exposed a compact tabular mesh hierarchy and draw-call ledger using monospace figures so oversized buffers and unmerged nodes stand out immediately.',
      'Engineered client-side drag-and-drop parsing and clean .glb export validation with zero remote uploads, ensuring strict privacy for client models.',
    ],
    wireframeLabels: [
      'Studio Stage & Wireframe Toggle',
      'Mesh Hierarchy & Poly Ledger',
      'Export Validation Checklist',
    ],
  },
];

export const WORKFLOW_SKILLS: string[] = [
  'Figma',
  'UI/UX Systems',
  'Next.js',
  'Three.js',
  'WebGL2',
  'PHP/MySQL',
];
