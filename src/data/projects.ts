export type ProjectTier = 'major' | 'hobbyist';
export type ProjectAspectRatio = '16:9' | '4:3';
export type ProjectIconType = 'layout-dashboard' | 'box' | 'flower-2' | 'grid-3x3';
export type PlaceholderTone = 'light-gray' | 'mid-gray' | 'soft-gray' | 'dark-graphite';

export interface ProjectThemeMedia {
  lightSrc: string;
  darkSrc: string;
  alt: string;
  caption?: string;
}

export interface ProjectScreenItem {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  lightSrc: string;
  darkSrc: string;
  alt: string;
}

export interface ProjectMetricItem {
  label: string;
  value: string;
  detail?: string;
}

export interface ProjectArchitectureLayer {
  index: string;
  name: string;
  summary: string;
}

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
  heroMedia?: ProjectThemeMedia;
  galleryScreens?: ProjectScreenItem[];
  metrics?: ProjectMetricItem[];
  architectureLayers?: ProjectArchitectureLayer[];
  liveUrl?: string;
}

export const PROJECTS: ProjectItem[] = [
  {
    id: 'project-bloomhub',
    index: '01',
    slug: 'bloomhub',
    title: 'BloomHub',
    tier: 'major',
    clientOrContext:
      'Capstone Client Platform — Annsthetic Flowers & Gift (Sipocot & Daet Branches)',
    aspectRatio: '16:9',
    placeholderLabel: 'BloomHub Platform — Adaptive Light & Dark UI',
    placeholderTone: 'light-gray',
    iconType: 'layout-dashboard',
    tags: [
      'UI/UX Architecture',
      'Multi-Branch POS',
      'FEFO/FIFO Inventory',
      'Analytics',
    ],
    role: 'Co-Researcher, UI/UX Designer & Systems Architect',
    buildApproach:
      'Lead UX, 4-Layer Architecture & Manual QA + Agentic AI-Assisted Implementation',
    stack: [
      'PHP 8.2',
      'MySQL 8.0 / PDO',
      'JavaScript',
      'Bootstrap 5',
      'Chart.js',
      'ESC/POS',
    ],
    summary:
      'A production multi-branch floral management platform (bloomhub.shop) unifying customer e-commerce, quote-first custom bouquet ordering, counter POS with ESC/POS thermal tagging, FEFO/FIFO perishable stock control, and branch profit/spoilage analytics for Annsthetic Flowers & Gift.',
    problemStatement:
      'Operating physical branches in Sipocot, Camarines Sur and Daet, Camarines Norte (30–50 daily walk-in and online customers per branch), Annsthetic Flowers & Gift previously relied on manual messaging, paper receipts, and untracked flower batches—creating concurrent overselling, perishable stem spoilage, delayed custom quotes, and opaque branch margins. BloomHub consolidates storefront commerce, cashier POS terminals, recipe-driven inventory, and executive financial reporting into one relational 4-layer monolith.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_7ea5c2e0.png',
      darkSrc: '/assets/aistudio/image_36279446.png',
      alt: 'BloomHub customer storefront landing page for Annsthetic Flowers',
      caption: 'Storefront · POS Terminal · Owner Analytics — Adaptive Light / Dark UI',
    },
    galleryScreens: [
      {
        id: 'bloomhub-landing',
        index: '01',
        title: 'Storefront Landing Page',
        subtitle:
          'Public Annsthetic Flowers storefront featuring catalog browsing, quote-first custom bouquet entry, order tracking, and synchronized light/dark theme support.',
        lightSrc: '/assets/aistudio/image_7ea5c2e0.png',
        darkSrc: '/assets/aistudio/image_36279446.png',
        alt: 'BloomHub storefront landing page for Annsthetic Flowers',
      },
      {
        id: 'bloomhub-pos',
        index: '02',
        title: 'Point of Sale Terminal',
        subtitle:
          'Branch-scoped cashier workspace displaying BOM-computed buildable stock, live COGS and gross margin tags per bouquet, walk-in discounts, and ESC/POS thermal receipt and barcode printing.',
        lightSrc: '/assets/aistudio/image_86c0ad76.png',
        darkSrc: '/assets/aistudio/image_3b3182b9.png',
        alt: 'BloomHub branch Point of Sale terminal with bouquet margin tags, shopping bag, and live COGS profit summary',
      },
      {
        id: 'bloomhub-analytics',
        index: '03',
        title: 'Owner Analytics Dashboard',
        subtitle:
          'Global and per-branch executive reporting covering revenue, completed orders, COGS, spoilage loss, gross and net profit, Sales ROI %, active stock batches, and SheetJS (.xlsx) exports.',
        lightSrc: '/assets/aistudio/image_3c189ad7.png',
        darkSrc: '/assets/aistudio/image_2d69d70f.png',
        alt: 'BloomHub Owner Analytics Dashboard displaying global branch revenue, gross and net profit, COGS, spoilage cost, and Revenue vs. Gross Profit trends',
      },
    ],
    metrics: [
      {
        label: 'UAT Functionality',
        value: '94.61%',
        detail: 'ISO/IEC 9126 (n=27)',
      },
      {
        label: 'UAT Usability',
        value: '93.65%',
        detail: '100% nav & clarity',
      },
      {
        label: 'Functional Tests',
        value: '49 / 52',
        detail: '94.23% pass rate',
      },
      {
        label: 'Relational Schema',
        value: '30+ Tables',
        detail: '23 core ERD entities',
      },
    ],
    architectureLayers: [
      {
        index: 'L1',
        name: 'Client & Counter Hardware',
        summary:
          'Bootstrap 5, dual light/dark CSS tokens, Vanilla JS, Chart.js, SheetJS (.xlsx export), USB 1D barcode scanner, and POS58/80mm ESC/POS thermal printers via QZ Tray WebSocket / Win32 RawPrinter with browser print fallback.',
      },
      {
        index: 'L2',
        name: 'Security & Session Guard',
        summary:
          'Isolated staff and customer session namespaces (20-min passive timeout), RBAC + branch scoping, Bcrypt + 6-digit Email OTP 2FA with hashed recovery codes, RA 10173 Data Privacy consent logging, and server-side checkout price recalculation.',
      },
      {
        index: 'L3',
        name: 'Domain & Calculation Engines',
        summary:
          'Modular PHP 8.2+ services driving Hybrid FEFO/FIFO stock deduction, BOM recipe buildability, split-horizon perishable deferral, dual-ledger Money Bouquets, COGS snapshots, and digital payment proof validation.',
      },
      {
        index: 'L4',
        name: 'Data & Cloud Services',
        summary:
          'Cloud MySQL 8.0 / MariaDB via native PDO (emulated prepares disabled) across 30+ normalized tables, deployed to Hostinger Cloud (bloomhub.shop) with PHPMailer v7.1 SMTP notifications.',
      },
    ],
    uxDecisions: [
      'Engineered a Hybrid FEFO/FIFO + BOM Recipe Engine inside PDO ACID transactions with SELECT ... FOR UPDATE row-level locking: perishable stems deduct by earliest expiry (FEFO) while wrappers and ribbons deduct by oldest delivery (FIFO), with split-horizon deferral holding fresh stem deduction on advance orders scheduled more than 2 days ahead.',
      'Locked unit supplier cost snapshots (sales_items.si_cost) at checkout and built a Dual-Ledger Money Bouquet engine that isolates pass-through custodial cash bills from store revenue—producing auditable COGS, Spoilage Loss, Gross/Net Profit, Sales ROI %, and Net Sales ROI % across Sipocot and Daet branches.',
      'Designed a Quote-First Custom Bouquet Builder enforcing balanced composition (minimum 1 flower stem, 1 wrapper, 1 ribbon) with a live florist COGS/markup calculator (+50%/+100%/+150%), paired with a strict 3-hour self-service cancellation window while Pending and an explicit refund state machine.',
      'Standardized stock units to base PCS (bundle-to-piece conversion) and built pure-PHP 1-bit Code 128-B raster bitmaps (GS v 0) for POS58/80mm thermal barcode stickers alongside manual digital payment proof verification for GCash (13-digit check), BPI Bank Transfer, and Palawan Express (full or 50% downpayment).',
      'Validated system reliability and UX against ISO/IEC 9126 with 27 end users and 52 functional test cases—achieving 100% functional pass rates on POS/Inventory (19/19) and Thermal Item Tagging (2/2), 94.61% overall Functionality, and 93.65% Usability.',
    ],
    wireframeLabels: [
      'Storefront Landing Page',
      'Point of Sale Terminal',
      'Owner Analytics Dashboard',
    ],
    liveUrl: 'https://bloomhub.shop',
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
