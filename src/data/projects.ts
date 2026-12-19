export type ProjectTier = 'major' | 'hobbyist' | 'design';
export type DesignCategory =
  | 'editorial-print'
  | 'figma-uiux'
  | 'frontend-prototype';
export type DesignFilterValue = 'all' | DesignCategory;
export type ProjectAspectRatio = '16:9' | '4:3';
export type ProjectIconType =
  | 'layout-dashboard'
  | 'box'
  | 'flower-2'
  | 'grid-3x3'
  | 'book-open'
  | 'figma'
  | 'layout-template'
  | 'zap';
export type PlaceholderTone =
  | 'light-gray'
  | 'mid-gray'
  | 'soft-gray'
  | 'dark-graphite';

export interface ProjectThemeMedia {
  lightSrc: string;
  darkSrc: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
  fit?: 'cover' | 'contain';
}

export interface ProjectScreenItem {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  lightSrc: string;
  darkSrc: string;
  alt: string;
  orientation?: 'landscape' | 'portrait' | 'square';
  width?: number;
  height?: number;
}

export interface ProjectSpreadItem {
  id: string;
  index: string;
  label: string;
  title: string;
  caption: string;
  imageSrc?: string;
  alt: string;
  aspectRatio?: '4:3' | '16:10' | '3:4';
  orientation?: 'landscape' | 'portrait' | 'square';
  width?: number;
  height?: number;
  placeholderToken?: string;
}

export interface ProjectEditorialSpecs {
  role: string;
  tooling: string;
  gridTypography: string;
  publicationContext: string;
}

export interface ProjectPrototypeConfig {
  embedUrl: string;
  externalUrl?: string;
  providerLabel: string;
  placeholderToken: string;
  statusNote: string;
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
  designCategory?: DesignCategory;
  designIndex?: string;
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
  spreads?: ProjectSpreadItem[];
  editorialSpecs?: ProjectEditorialSpecs;
  prototype?: ProjectPrototypeConfig;
  metrics?: ProjectMetricItem[];
  architectureHeading?: string;
  architectureTag?: string;
  architectureLayers?: ProjectArchitectureLayer[];
  liveUrl?: string;
  liveLabel?: string;
  liveStatusLabel?: string;
  repoUrl?: string;
  crtDiskId?: string | null;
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
    role: 'Systems Architect, UI/UX Designer & Agentic Builder',
    buildApproach:
      'Human-led UI/UX, 4-Layer Architecture & Manual QA · Agentic AI Implementation',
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
      lightSrc: '/assets/aistudio/image_7ea5c2e0.webp',
      darkSrc: '/assets/aistudio/image_36279446.webp',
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
        lightSrc: '/assets/aistudio/image_7ea5c2e0.webp',
        darkSrc: '/assets/aistudio/image_36279446.webp',
        alt: 'BloomHub storefront landing page for Annsthetic Flowers',
        orientation: 'landscape',
        width: 1900,
        height: 917,
      },
      {
        id: 'bloomhub-pos',
        index: '02',
        title: 'Point of Sale Terminal',
        subtitle:
          'Branch-scoped cashier workspace displaying BOM-computed buildable stock, live COGS and gross margin tags per bouquet, walk-in discounts, and ESC/POS thermal receipt and barcode printing.',
        lightSrc: '/assets/aistudio/image_86c0ad76.webp',
        darkSrc: '/assets/aistudio/image_3b3182b9.webp',
        alt: 'BloomHub branch Point of Sale terminal with bouquet margin tags, shopping bag, and live COGS profit summary',
        orientation: 'landscape',
        width: 1600,
        height: 758,
      },
      {
        id: 'bloomhub-analytics',
        index: '03',
        title: 'Owner Analytics Dashboard',
        subtitle:
          'Global and per-branch executive reporting covering revenue, completed orders, COGS, spoilage loss, gross and net profit, Sales ROI %, active stock batches, and SheetJS (.xlsx) exports.',
        lightSrc: '/assets/aistudio/image_3c189ad7.webp',
        darkSrc: '/assets/aistudio/image_2d69d70f.webp',
        alt: 'BloomHub Owner Analytics Dashboard displaying global branch revenue, gross and net profit, COGS, spoilage cost, and Revenue vs. Gross Profit trends',
        orientation: 'landscape',
        width: 1917,
        height: 922,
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
        detail: '3 deferred non-blocking edge cases',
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
      'Validated system reliability and UX against ISO/IEC 9126 with 27 end users and 52 functional test cases—passing 49/52 (100% on POS/Inventory 19/19 and Thermal Item Tagging 2/2) with 3 non-blocking edge cases formally deferred post-defense, achieving 94.61% Functionality and 93.65% Usability.',
    ],
    wireframeLabels: [
      'Storefront Landing Page',
      'Point of Sale Terminal',
      'Owner Analytics Dashboard',
    ],
    liveUrl: 'https://bloomhub.shop',
  },
  {
    id: 'project-kuryentipid',
    index: '01',
    slug: 'kuryentipid',
    title: 'KuryenTipid',
    tier: 'hobbyist',
    clientOrContext:
      'Know your bill before it arrives. — Native Android (Offline-First) · boostedbycaffeine · Active Development (v2.0)',
    aspectRatio: '16:9',
    placeholderLabel: 'KuryenTipid — Offline-First Native Android Preview',
    placeholderTone: 'dark-graphite',
    iconType: 'zap',
    tags: [
      'Kotlin',
      'Jetpack Compose',
      'Offline-First Android',
      'CameraX · ML Kit',
    ],
    role: 'Solo Android Developer & UI/UX Designer',
    buildApproach:
      'Native Android (Offline-First) · boostedbycaffeine · Active Development (v2.0)',
    stack: [
      'Kotlin',
      'Jetpack Compose',
      'Material 3',
      'Jetpack DataStore',
      'kotlinx.serialization',
      'CameraX',
      'Google ML Kit',
      'MediaPipe',
      'JUnit 4',
      'Gradle',
      'GitHub Actions',
    ],
    summary:
      'An offline-first native Android electricity estimator, Philippine co-op rate tracker, and household bill splitter built around realistic appliance load modeling and an accessible monochrome interface.',
    problemStatement:
      'Philippine households, families, and boarding houses frequently face bill shock from fluctuating electric cooperative generation charges—and standard wattage calculators worsen the problem by multiplying peak nameplate watts across flat hours. KuryenTipid replaces naive wattage math with a physics-grounded Philippine residential estimator that runs 100% offline, combines local utility rate tracking with shared-and-personal bill splitting, and lets users verify estimates directly against their electric meter or appliance rating plates.',
    heroMedia: {
      lightSrc: '/assets/aistudio/1797066867578_df0e0a97.jpg',
      darkSrc: '/assets/aistudio/1797067268718_5e4ce169.jpg',
      alt: 'KuryenTipid adaptive light and OLED dark showcase displaying the monthly bill estimator, offline camera wattage scanner, Philippine utility presets, and shareable bill breakdown',
      caption:
        'KuryenTipid — Know your bill before it arrives (Light #FAFAFA & Dark OLED #0A0A0A)',
      width: 2720,
      height: 1530,
    },
    galleryScreens: [
      {
        id: 'kuryentipid-showcase',
        index: '01',
        title: 'Adaptive Light & OLED Dark Showcase',
        subtitle:
          'Editorial monochrome system pairing high-contrast light (#FAFAFA) and battery-saving OLED dark (#0A0A0A) themes with tnum tabular peso alignment, 14sp+ scalable type, and a custom 1.75dp-stroke lightning-percentage identity.',
        lightSrc: '/assets/aistudio/1797066867578_df0e0a97.jpg',
        darkSrc: '/assets/aistudio/1797067268718_5e4ce169.jpg',
        alt: 'KuryenTipid four-screen showcase banner showing Home Estimator, Detected Appliance Scanner, Rates & Split, and Share Bill Breakdown in adaptive Light and OLED Dark themes',
        orientation: 'landscape',
        width: 2720,
        height: 1530,
      },
      {
        id: 'kuryentipid-home',
        index: '02',
        title: 'Home Dashboard & Tipid Simulator',
        subtitle:
          'Monthly bill readout (₱1,072) with an honest ±12% estimate range, active CASURECO I rate pill, daily cost and kWh totals, swipe-to-remove appliance cards, and 48dp accessible hour steppers.',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-06-441_com.aistudio.kuryentipid.mkrxqz_6381dac8.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-06-441_com.aistudio.kuryentipid.mkrxqz_6381dac8.jpg',
        alt: 'KuryenTipid Home dashboard showing ₱1,072 estimated monthly bill, ±12% range, CASURECO I ₱12.50/kWh rate, Tipid Simulator button, and Stand/Desk Fan appliance card with 8h/day stepper',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
      {
        id: 'kuryentipid-scanner-viewfinder',
        index: '03',
        title: 'Offline Camera Wattage Scanner',
        subtitle:
          'Zero-cost on-device CameraX scanner supporting Spec Label OCR, visual Appliance classification, DOE energy label QR scanning, and Model No. lookup with instant quick-pick chips and zero cloud APIs.',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-03-04-093_com.aistudio.kuryentipid.mkrxqz_ec2a693f.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-03-04-093_com.aistudio.kuryentipid.mkrxqz_ec2a693f.jpg',
        alt: 'KuryenTipid offline CameraX wattage scanner viewfinder framing a wall fan with Spec Label, Appliance, and Model No. mode selector tabs',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
      {
        id: 'kuryentipid-visual-detection',
        index: '04',
        title: 'On-Device Appliance Detection & Cycling Toggle',
        subtitle:
          'MediaPipe and Google ML Kit visual detection pre-filling appliance name and wattage (electric fan · 81% · 65W) alongside an Inverter / Cycling Load toggle for realistic compressor duty cycles.',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-03-12-696_com.aistudio.kuryentipid.mkrxqz_4202e9eb.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-03-12-696_com.aistudio.kuryentipid.mkrxqz_4202e9eb.jpg',
        alt: 'KuryenTipid Detected Appliance sheet showing visual estimate matched to electric fan at 81% confidence, 65W pre-fill, and Inverter / Cycling Load switch',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
      {
        id: 'kuryentipid-appliance-estimator',
        index: '05',
        title: 'Guided Appliance Type Estimator',
        subtitle:
          'No-sticker wattage lookup across Philippine household Lights, Fans, Heaters, and Split AC tiers—resolving Room Standard LED bulbs (10W) without hunting for faded rating plates.',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-03-00-051_com.aistudio.kuryentipid.mkrxqz_164bf2eb.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-03-00-051_com.aistudio.kuryentipid.mkrxqz_164bf2eb.jpg',
        alt: 'KuryenTipid Estimate by Appliance Type sheet comparing Lights, Fans, Heater, and Split AC specs to generate a 10W Room Standard LED Bulb estimate',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
      {
        id: 'kuryentipid-add-appliance',
        index: '06',
        title: 'Add Appliance & Power Behavior Sheet',
        subtitle:
          'Ergonomic entry combining quick-pick presets, manual wattage input, 48dp quantity and hours/minutes steppers, selectable Power Behavior (Steady vs. Cycling), variable Usage Patterns, and bill assignment.',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-07-14-530_com.aistudio.kuryentipid.mkrxqz_a2ec2da9.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-07-14-530_com.aistudio.kuryentipid.mkrxqz_a2ec2da9.jpg',
        alt: 'KuryenTipid Add Appliance sheet displaying Quick-Pick Presets, Wattage input, Quantity and Hours/Minutes steppers, Power Behavior, Usage Pattern, and Icon & Bill Assignment',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
      {
        id: 'kuryentipid-utility-rates',
        index: '07',
        title: 'Philippine Electric Co-op & Utility Presets',
        subtitle:
          'Editable ₱/kWh presets for CASURECO I–IV, MERALCO (with tiered distribution scaling), VECO, ALECO, Davao Light, and Custom manual rates to track shifting monthly generation charges.',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-12-544_com.aistudio.kuryentipid.mkrxqz_10cc024c.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-12-544_com.aistudio.kuryentipid.mkrxqz_10cc024c.jpg',
        alt: 'KuryenTipid Utility Rate screen listing editable presets for CASURECO I through IV, MERALCO, VECO, ALECO, Davao Light, and Custom manual rate entry',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
      {
        id: 'kuryentipid-true-rate',
        index: '08',
        title: 'True Rate Helper, Phantom Load & Discounts',
        subtitle:
          'Bill-to-rate calculator baking generation, transmission, system loss, and VAT into one effective ₱/kWh figure—paired with optional Standby Phantom Load (+15 kWh/mo) and Senior/Lifeline discounts (≤ 100 kWh).',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-16-748_com.aistudio.kuryentipid.mkrxqz_aba4b168.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-16-748_com.aistudio.kuryentipid.mkrxqz_aba4b168.jpg',
        alt: 'KuryenTipid Bill Adjustments & Discounts screen featuring True Rate Helper inputs, Standby Phantom Load toggle, and Senior/Lifeline residential discounts',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
      {
        id: 'kuryentipid-bill-splitter',
        index: '09',
        title: 'Household & Dorm Shared + Personal Splitter',
        subtitle:
          'Switches cleanly between Even Split and Shared + Personal billing—dividing common household appliances equally while isolating private room loads per housemate with exportable breakdown cards.',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-40-331_com.aistudio.kuryentipid.mkrxqz_54c7d120.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-40-331_com.aistudio.kuryentipid.mkrxqz_54c7d120.jpg',
        alt: 'KuryenTipid Household Bill Splitter in Shared + Personal mode displaying the Shared Appliances Pool and individual member monthly and daily shares',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
      {
        id: 'kuryentipid-assignments',
        index: '10',
        title: 'Per-Member Appliance Assignments',
        subtitle:
          'Fast single-tap matrix assigning each household device—fans, inverter fridge, rice cooker, LED lights, and Wi-Fi router—to Shared or an individual member for transparent dorm accounting.',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-29-432_com.aistudio.kuryentipid.mkrxqz_8a9f73e5.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-04-29-432_com.aistudio.kuryentipid.mkrxqz_8a9f73e5.jpg',
        alt: 'KuryenTipid Appliance Assignments list allowing one-tap switching between Shared, Member 1, and Member 2 per appliance',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
      {
        id: 'kuryentipid-meter-check',
        index: '11',
        title: 'Meter Cross-Check & Standby Calibration',
        subtitle:
          'Reconciles consecutive electric meter dial readings against the appliance estimate to surface hidden consumption variance (+20.2 kWh / +24%), archive history, and calibrate standby load in one tap.',
        lightSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-05-38-383_com.aistudio.kuryentipid.mkrxqz_67bd1fc1.jpg',
        darkSrc:
          '/assets/aistudio/Screenshot_2026-12-12-17-05-38-383_com.aistudio.kuryentipid.mkrxqz_67bd1fc1.jpg',
        alt: 'KuryenTipid Meter Check variance panel showing ₱1,325.00 actual meter bill versus 85.8 kWh appliance estimate with +20.2 kWh variance alert and Calibrate Standby Load action',
        orientation: 'portrait',
        width: 720,
        height: 1650,
      },
    ],
    metrics: [
      {
        label: 'Offline Engine',
        value: '100% Local',
        detail: 'Zero cloud APIs · DataStore',
      },
      {
        label: 'Estimate Range',
        value: '±12%',
        detail: 'Physics-grounded load math',
      },
      {
        label: 'PH Utilities',
        value: '8+ Presets',
        detail: 'CASURECO I–IV, MERALCO+',
      },
      {
        label: 'Accessibility',
        value: '48dp · 14sp+',
        detail: 'OLED dark & tnum numerals',
      },
    ],
    architectureHeading: 'Offline-First Android & Load Engine Architecture',
    architectureTag: 'Kotlin · Jetpack Compose · On-Device ML',
    architectureLayers: [
      {
        index: 'L1',
        name: 'Realistic Philippine Residential Load Engine',
        summary:
          'Replaces flat peak-watt multiplication with appliance-specific duty modeling: inverter aircon pull-down and steady-state cycles, refrigerator daily PELP baselines, two-stage rice cooker cook/keep-warm phases, per-load washing machines, optional standby phantom load, and an honest ±12% estimate band.',
      },
      {
        index: 'L2',
        name: 'On-Device CameraX, ML Kit & MediaPipe Scanner',
        summary:
          'Runs zero-cost rating plate OCR, DOE energy label QR scanning, and visual appliance classification completely offline on-device—pre-filling wattage and cycling defaults without cloud round-trips or subscription keys.',
      },
      {
        index: 'L3',
        name: 'PH Utility Rates, Discounts & Shared/Personal Splitter',
        summary:
          'Combines editable presets for CASURECO I–IV, MERALCO (with tiered distribution scaling), VECO, ALECO, and Davao Light with a True Rate Helper, ≤ 100 kWh Lifeline/Senior Citizen discounts, Shared + Personal dorm splitting, and consecutive Meter Reading Cross-Check variance alerts.',
      },
      {
        index: 'L4',
        name: 'Editorial Monochrome Compose UI, DataStore & Cloud CI',
        summary:
          'Built in Kotlin + Jetpack Compose (Material 3) with #FAFAFA light and #0A0A0A OLED dark themes, tnum tabular peso numerals, custom 1.75dp-stroke Android Vector Drawables (zero emoji), Jetpack DataStore + kotlinx.serialization persistence, JUnit 4 tests, and automated GitHub Actions APK builds.',
      },
    ],
    uxDecisions: [
      'Replaced misleading nameplate-watt multiplication with a physics-grounded Philippine load engine covering inverter aircon pull-down/steady-state cycles, refrigerator daily PELP baselines, two-stage rice cooker cook/keep-warm phases, per-load washing machines, optional standby draw, and a transparent ±12% estimate range.',
      'Built an editable Philippine utility preset catalog (CASURECO I–IV, MERALCO tiered distribution scaling, VECO, ALECO, Davao Light) paired with a True Rate Helper (last total ₱ ÷ total kWh) and optional Lifeline/Senior Citizen discounts for accounts at or under 100 kWh.',
      'Designed Household & Dorm Bill Splitting around both Even Split and Shared + Personal modes so housemates split shared appliances equally while isolating private room loads—exportable as clean card images or plain text.',
      'Added a consecutive Meter Reading Cross-Check that compares actual electric meter dials against the appliance estimate to flag hidden standby or AC variance and calibrate phantom load in a single tap.',
      'Eliminated cloud OCR dependencies by pairing CameraX, Google ML Kit, and MediaPipe for 100% offline rating-plate OCR, DOE energy label QR scanning, and visual appliance classification.',
      'Crafted an all-ages Editorial Monochrome interface (#FAFAFA light / #0A0A0A OLED dark) with 48dp steppers alongside manual hour entry, swipe-to-remove gestures, tnum tabular peso alignment, 14sp+ scalable type, and zero emoji icons—backed by Jetpack DataStore and automated GitHub Actions APK CI.',
    ],
    wireframeLabels: [
      'Home Estimator & Tipid Simulator',
      'Offline Camera Wattage Scanner',
      'PH Utility Presets & Household Splitter',
      'Meter Cross-Check & Standby Calibration',
    ],
    liveStatusLabel: 'Active Dev · v2.0',
    repoUrl: 'https://github.com/BoostedByCaffeine/KuryenTipid-.git',
    crtDiskId: 'kuryentipid',
  },
  {
    id: 'project-klasik-3d',
    index: '02',
    slug: 'klasik-3d',
    title: 'Klasik 3D: Garage Garden Cafe',
    tier: 'hobbyist',
    clientOrContext:
      'First-Person 3D Barista Simulator & Interactive Audio Hangout (v2.5.0 · Build 250)',
    aspectRatio: '4:3',
    placeholderLabel: 'Klasik 3D: Garage Garden Cafe — WebGL2 Preview',
    placeholderTone: 'mid-gray',
    iconType: 'box',
    tags: ['React 19', 'TypeScript', 'Three.js / WebGL2', 'Web Audio · PWA/APK'],
    role: 'Creative Director, 3D/UI Designer & Agentic Builder',
    buildApproach:
      'Procedural Three.js World, Custom Web Audio Synth & Multi-Platform PWA/APK · Agentic AI Implementation',
    stack: [
      'React 19',
      'TypeScript',
      'Three.js',
      'WebGL2',
      'Web Audio API',
      'PWA & Capacitor Android',
    ],
    summary:
      'A stylized low-poly first-person 3D barista simulator, cozy cafe management game, and interactive audio hangout built with React, TypeScript, and Three.js—playable across desktop browsers, iOS Safari, installable PWAs, and signed Android APKs.',
    problemStatement:
      'Born as a personal gift centered around tactile barista rhythm, a classic red 1990 Mazda Miata MX-5, cafe cats in custom outfits, and peaceful world sceneries, Klasik 3D grew into a deep deterministic 3D simulation. The engineering challenge was delivering smooth 6-station first-person brewing, 9 living indoor-outdoor 3D biomes, conformal cat cosmetics, offline procedural audio, full-bleed iOS Safari viewport handling, and signed in-place Android APK updates inside a fast, zero-dependency low-poly WebGL bundle.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_6be637b5.webp',
      darkSrc: '/assets/aistudio/image_6be637b5.webp',
      alt: 'Klasik 3D Garage Garden Cafe title screen featuring the low-poly red 1990 Mazda Miata MX-5 parked outside the storefront',
      caption: 'Klasik 3D: Garage Garden Cafe (v2.5.0) — BoostedByCaffeine Studios',
    },
    galleryScreens: [
      {
        id: 'klasik-title-miata',
        index: '01',
        title: 'Title Screen & 1990 Mazda Miata MX-5',
        subtitle:
          'Interactive storefront attract scene showcasing the low-poly classic red 1990 Mazda Miata MX-5 with glowing pop-up headlights, cyber-alley reflections, and quick access to Views, Cats, and the personal Developer Note.',
        lightSrc: '/assets/aistudio/image_6be637b5.webp',
        darkSrc: '/assets/aistudio/image_6be637b5.webp',
        alt: 'Klasik 3D title screen showing the Garage Garden Cafe entrance and red 1990 Mazda Miata MX-5',
        orientation: 'landscape',
        width: 1917,
        height: 915,
      },
      {
        id: 'klasik-barista-counter',
        index: '02',
        title: '6-Station First-Person Barista Counter',
        subtitle:
          'C1-continuous camera navigation across Pastry Case, Orders, Espresso Bar, Milk & Tea, Serve Counter, and Audio Deck—supporting both HUD controls and direct 3D object raycasting in Realism Mode across 16 craft drinks and 3 pastries.',
        lightSrc: '/assets/aistudio/image_d38ae64b.webp',
        darkSrc: '/assets/aistudio/image_d38ae64b.webp',
        alt: 'First-person barista counter in Klasik 3D showing waiting patrons, order tickets, recipe book POS, pastry case, grinder, and espresso machine',
        orientation: 'landscape',
        width: 1600,
        height: 764,
      },
      {
        id: 'klasik-cats-wardrobe',
        index: '03',
        title: 'Cafe Cats & Conformal 3D Wardrobe',
        subtitle:
          '12 unique adoptable and unlockable cafe cats (from Champy to Lilo and secret Tisay) paired with 25 adaptive cosmetics across 5 slots, including the meta-unlocked Skeleton T-Rex Costume fitted via ray-ellipsoid fur-clearance math.',
        lightSrc: '/assets/aistudio/image_0ed2291b.webp',
        darkSrc: '/assets/aistudio/image_0ed2291b.webp',
        alt: 'Champy the cafe cat wearing the Skeleton T-Rex Costume on the counter bed with the 360-degree Wardrobe customization drawer open',
        orientation: 'landscape',
        width: 1917,
        height: 916,
      },
      {
        id: 'klasik-supply-phone',
        index: '04',
        title: 'Klasik Express Barista Supply Phone',
        subtitle:
          'Diegetic in-shift mobile supply interface managing City Delivery Scooter restocks, overflow 2x inventory caps for beans, milk, syrups, and cups, active cat perks, and direct street grocery access.',
        lightSrc: '/assets/aistudio/image_ac2cfbe5.webp',
        darkSrc: '/assets/aistudio/image_ac2cfbe5.webp',
        alt: 'Klasik Express Barista Supply Phone overlay inside Klasik 3D managing beans, milk, syrups, and cups inventory restocks',
        orientation: 'landscape',
        width: 1905,
        height: 891,
      },
      {
        id: 'klasik-busy-street',
        index: '05',
        title: 'Step Outside Overlook — The Busy Street',
        subtitle:
          'Outdoor Porch, Scenic Overlook, and Look Back camera system framing the living cafe facade, parked delivery scooter, indoor Miata showroom bay, sidewalk obstacle-avoiding pedestrians, and neighborhood street traffic.',
        lightSrc: '/assets/aistudio/image_620bd4ed.webp',
        darkSrc: '/assets/aistudio/image_620bd4ed.webp',
        alt: 'Outdoor street view looking back at the Klasik 3D Garage Garden Cafe facade with parked red delivery scooter and indoor Miata',
        orientation: 'landscape',
        width: 1600,
        height: 765,
      },
      {
        id: 'klasik-sceneries-catalog',
        index: '06',
        title: '9 Living 3D Sceneries & Upgrades Catalog',
        subtitle:
          'Progression hub spanning 9 global 3D biomes (from Mayon Volcano and Tagaytay Ridges to Kyoto, Rio, Paris, Swiss Alps, and Mt. Everest), 6 architectural interior themes, weather-reactive patron outfits, and $50K Golden Espresso unlocks.',
        lightSrc: '/assets/aistudio/image_fb12ecab.webp',
        darkSrc: '/assets/aistudio/image_fb12ecab.webp',
        alt: 'Klasik 3D Cafe Upgrades and 9 Living 3D Outdoor Views catalog modal showing sceneries, outfits, cafe cats, and skins tabs',
        orientation: 'landscape',
        width: 1917,
        height: 897,
      },
      {
        id: 'klasik-brazilian-favela',
        index: '07',
        title: 'Brazilian Favela Hillside Overlook',
        subtitle:
          'Rio-inspired 3D outdoor scenery featuring sun-drenched terraced homes, colorful ~32-step mosaic hillside stairways with step-synced NPC climbs, street ambiance, and live time-of-day lighting.',
        lightSrc: '/assets/aistudio/image_7ea66c7e.webp',
        darkSrc: '/assets/aistudio/image_7ea66c7e.webp',
        alt: 'Brazilian Favela outdoor overlook in Klasik 3D featuring colorful mosaic stairways, terraced houses, and street performer with boombox',
        orientation: 'landscape',
        width: 1912,
        height: 930,
      },
    ],
    metrics: [
      {
        label: '3D Sceneries',
        value: '9 Biomes',
        detail: 'Dynamic climate & overlooks',
      },
      {
        label: 'Craft Menu',
        value: '19 Craft Items',
        detail: '16 drinks · 3 artisan pastries',
      },
      {
        label: 'Cats & Wardrobe',
        value: '12 Cats · 25 Gear',
        detail: 'Conformal ellipsoid fit',
      },
      {
        label: 'Unit Tests',
        value: '106+',
        detail: 'Zero-DOM deterministic rules',
      },
    ],
    architectureHeading: 'Platform & 3D Engine Architecture',
    architectureTag: 'v2.5.0 · Build 250',
    architectureLayers: [
      {
        index: 'L1',
        name: 'Procedural Three.js World',
        summary:
          'Custom low-poly cafe and 9 modular outdoor biomes (Mayon, Kyoto, Rio stairs, Swiss funicular, Mt. Everest), 6 C1-continuous camera stations, rigged patrons & delivery riders, 1990 Miata bay, and AABB sidewalk obstacle steering.',
      },
      {
        index: 'L2',
        name: 'Deterministic Rules & Fit Math',
        summary:
          'Zero-DOM TypeScript simulation modules driving Career/Zen/Realism Mode, anti-exploit step-locks, dynamic 6-step tutorial resolution, secret NPC cooldowns, and ray-ellipsoid fur-clearance math across 12 cat body profiles.',
      },
      {
        index: 'L3',
        name: 'Unified Audio & Granular Synth',
        summary:
          '3-mode counter deck supporting offline 33/45 RPM vinyl (with BYO local tracks and crackle), curated & searchable Radio Browser live streams, Spotify PKCE/native deep-linking, and runtime-baked PCM granular weather & barista SFX.',
      },
      {
        index: 'L4',
        name: 'iOS Safari, PWA & Android APK',
        summary:
          'VisualViewport portrait-to-landscape stage engine with NDC touch remapping and adaptive FOV, version-synced offline service worker (klasik-3d-v2.5.0), and GitHub Actions Capacitor APK signing with single-source app-version.json for in-place updates.',
      },
    ],
    uxDecisions: [
      'Engineered C1-continuous camera choreography across 6 counter stations plus an optional Realism Mode toggle that switches from HUD buttons to direct 3D raycast interaction on the portafilter, tamper, grinder, steaming pitcher, borosilicate teapot, ice bin, and vinyl deck.',
      'Decoupled pastry pickup from drink construction and enforced anti-exploit order step-locks (orderAccepted, capped active prep slots, physical action locks) paired with a live-state 6-step first-drink tutorial that pauses customer mood drain.',
      'Built a conformal ray-ellipsoid surface fitting engine (CAT_COSMETIC_CLEARANCE = 0.028) so 25 hats, eyewear, chains, knit shirts, and skeletal costumes adapt cleanly across all 12 distinct cat body profiles without fur clipping.',
      'Solved mobile WebGL ergonomics via a dedicated iOS Safari VisualViewport engine that automatically rotates portrait phones 90 degrees into a full-bleed landscape stage while remapping touch coordinates into WebGL NDC space and adapting vertical FOV.',
      'Maintained 106+ deterministic Node unit tests across pure game rules, choreography, sidewalk AABB steering, biome modules, and single-source Capacitor versioning so signed Android APK releases upgrade in place without losing local saves.',
    ],
    wireframeLabels: [
      'Title Screen & 1990 Mazda Miata MX-5',
      '6-Station First-Person Barista Counter',
      'Cafe Cats & Conformal 3D Wardrobe',
    ],
    liveUrl: 'https://boostedbycaffeine.github.io/Klasik3D/',
    liveLabel: 'Play Live',
    repoUrl: 'https://github.com/BoostedByCaffeine/Klasik3D.git',
  },
  {
    id: 'project-lilos-garden',
    index: '03',
    slug: 'lilos-garden',
    title: "Lilo's Garden",
    tier: 'hobbyist',
    clientOrContext:
      'Reunited with Cheeto — HTML5 Canvas Pet Sanctuary & Companion PWA',
    aspectRatio: '4:3',
    placeholderLabel: "Lilo's Garden — HTML5 Canvas Preview",
    placeholderTone: 'soft-gray',
    iconType: 'flower-2',
    tags: [
      'HTML5 Canvas',
      'Vanilla JS',
      'Open-Meteo API',
      'Web Audio & Widgets',
    ],
    role: 'Creative Director, 3D/UI Designer & Agentic Builder',
    buildApproach:
      'Zero-Dependency Single-File Canvas Engine, CozyAudio Synth & Companion Widgets · Agentic AI Implementation',
    stack: [
      'HTML5 Canvas',
      'Vanilla JS',
      'CSS3',
      'Open-Meteo API',
      'Web Audio API',
      'localStorage',
    ],
    summary:
      'A zero-dependency single-file HTML5 Canvas cozy virtual pet sanctuary and memorial tribute honoring Lilo and Cheeto—featuring keyless live Open-Meteo weather, a rain-reactive gazebo shelter, Twin Polaroid uploads, 24 Forget-Me-Not blooms, synthesized CozyAudio, and Android home-screen widgets.',
    problemStatement:
      'Digital keepsakes rarely feel personal or enduring when wrapped inside heavy social templates. Lilo’s Garden — Reunited with Cheeto was crafted as a self-contained, zero-dependency HTML5 Canvas sandbox inspired by minimalist Stardew Valley warmth—honoring Lilo (pure white cat with blue eyes and blue collar) and Cheeto (orange tabby with blue and amber eyes) through organic diegetic interactions, live local weather, client-side persistence, and glanceable companion widgets.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_5c2426b0.webp',
      darkSrc: '/assets/aistudio/image_5c2426b0.webp',
      alt: "Lilo's Garden HTML5 Canvas sanctuary showing Lilo and Cheeto, the Memorial Stone with Forget-Me-Not blooms, covered cedar gazebo shelter, campfire, and parchment HUD",
      caption:
        "Lilo's Garden — Reunited with Cheeto (Zero-Dependency HTML5 Canvas)",
    },
    galleryScreens: [
      {
        id: 'lilos-garden-sanctuary',
        index: '01',
        title: 'Outdoor Memorial Garden Sanctuary',
        subtitle:
          'Adaptive HTML5 Canvas garden anchored around World Center (480, 320) featuring the Memorial Stone with 24 concentric Forget-Me-Not bloom slots, cedar gazebo shelter with berry velvet cushion (#9f1239) and hanging lantern, campfire, stepping stones, and live GPS weather whisper bar.',
        lightSrc: '/assets/aistudio/image_5c2426b0.webp',
        darkSrc: '/assets/aistudio/image_5c2426b0.webp',
        alt: "Lilo's Garden outdoor pixel-art memorial sanctuary with Lilo, Cheeto, gazebo shelter, and warm parchment top and bottom HUD",
        orientation: 'landscape',
        width: 1537,
        height: 887,
      },
      {
        id: 'lilos-garden-cottage',
        index: '02',
        title: 'Cozy Cottage Interior',
        subtitle:
          'Indoor wooden sanctuary room where Lilo and Cheeto rest near the woven rug beside the bed, study desk, bookshelf, and twin ceramic food bowls, with one-tap switching between Cottage and Garden views.',
        lightSrc: '/assets/aistudio/image_d7ae4355.webp',
        darkSrc: '/assets/aistudio/image_d7ae4355.webp',
        alt: "Cozy pixel-art cottage interior in Lilo's Garden showing wooden floorboards, bed, study desk, and Lilo and Cheeto resting indoors",
        orientation: 'square',
        width: 832,
        height: 882,
      },
      {
        id: 'lilos-garden-splash',
        index: '03',
        title: 'Mobile Entry & Companion Splash',
        subtitle:
          'Full-bleed portrait smartphone launch screen (100vw x 100dvh, zero letterboxing) uniting Lilo and Cheeto with touch-first gestures for panning, pinch-zooming, and petting.',
        lightSrc: '/assets/aistudio/image_456ecc32.webp',
        darkSrc: '/assets/aistudio/image_456ecc32.webp',
        alt: "Lilo's Garden mobile splash screen displaying pixel cats Lilo and Cheeto with a floating heart and Step into the Garden button",
        orientation: 'portrait',
        width: 595,
        height: 1280,
      },
      {
        id: 'lilos-garden-weather',
        index: '04',
        title: 'Sanctuary Sky Forecast (Live Open-Meteo)',
        subtitle:
          'Keyless Open-Meteo geolocation weather sheet mapping WMO codes and day/night flags into live SUNNY, CLOUDY, RAIN, and NIGHT states with city search, 24-hour hourly strip, and 7-day sanctuary outlook.',
        lightSrc: '/assets/aistudio/image_1845aded.webp',
        darkSrc: '/assets/aistudio/image_1845aded.webp',
        alt: "Sanctuary Sky Forecast mobile sheet in Lilo's Garden displaying live Open-Meteo weather for Sipocot with 24-hour and 7-day forecasts",
        orientation: 'portrait',
        width: 559,
        height: 1280,
      },
      {
        id: 'lilos-garden-widgets',
        index: '05',
        title: 'Android Home-Screen Companion Widgets',
        subtitle:
          "Glanceable Android widgets placing Lilo's live pixel window (local time and temperature) alongside the parchment Tasks & Sticky Note card directly on the mobile home screen.",
        lightSrc: '/assets/aistudio/image_57f2ec85.webp',
        darkSrc: '/assets/aistudio/image_57f2ec85.webp',
        alt: "Android home-screen widgets for Lilo's Garden showing Lilo at a nighttime pixel window with clock and temperature above a Tasks and Sticky Note widget",
        orientation: 'portrait',
        width: 720,
        height: 1254,
      },
    ],
    metrics: [
      {
        label: 'Runtime Deps',
        value: '0 Deps',
        detail: 'Single-file Canvas & JS',
      },
      {
        label: 'Forget-Me-Nots',
        value: '24 Blooms',
        detail: '1 new flower per 3 pets',
      },
      {
        label: 'Polaroid Engine',
        value: '3-Tier',
        detail: 'Upload, asset & 64px art',
      },
      {
        label: 'Touch Hitboxes',
        value: '1.45x',
        detail: '100dvh mobile ergonomics',
      },
    ],
    architectureHeading: 'Canvas Engine & Companion Architecture',
    architectureTag: 'Zero-Dependency Sandbox',
    architectureLayers: [
      {
        index: 'L1',
        name: 'Adaptive Viewport & Touch Camera',
        summary:
          'Dynamic resizeGardenViewport() expands to 100vw x 100dvh on phones (< 820px) with zero letterboxing, anchors all landmarks around World Center (480, 320), locks touch-action: none, and scales interactive hit radii by 1.45x on touch.',
      },
      {
        index: 'L2',
        name: 'Weather-Reactive Cat FSM & Gazebo',
        summary:
          'Keyless Open-Meteo GPS forecast maps WMO codes into SUNNY, CLOUDY, RAIN, and NIGHT (with local clock fallback), driving SEEK_SHELTER and SHELTERED states beneath the depth-sorted cedar gazebo roof plus PLAYFUL butterfly/firefly pounces.',
      },
      {
        index: 'L3',
        name: 'Twin Polaroids & CozyAudio Synth',
        summary:
          '3-tier image fallback (localStorage 260x260 cropped JPEG -> local assets -> procedural 64x64 pixel-art canvas portraits) paired with synthesized CozyAudio featuring carrier + LFO cat purr rumble, filtered pink-noise rain, and ascending bowl chimes.',
      },
      {
        index: 'L4',
        name: 'Warm Frosted Parchment UI & Widgets',
        summary:
          'Decluttered floating whisper pill, safe-area-aware bottom dock (env(safe-area-inset-*)), fluid mobile bottom sheets (< 640px), persistent 24-bloom Forget-Me-Not counter, and Android pixel-window & sticky-note home widgets.',
      },
    ],
    uxDecisions: [
      'Built a 3-tier Twin Polaroid Tribute system for Lilo (-2.5deg) and Cheeto (+2.5deg) that checks localStorage center-square 260x260 JPEG uploads, local project assets, and procedural 64x64 pixel-art canvas portraits so a broken image icon never appears.',
      'Eliminated black bars and letterboxing on portrait and landscape smartphones via resizeGardenViewport() (100vw x 100dvh) while anchoring the Memorial Stone, gazebo, bowls, and wander bounds around (480, 320) with 1.45x expanded touch hit radii.',
      'Replaced technical debug chrome with a decluttered Warm Frosted Parchment interface (floating whisper pill + cozy dock) and diegetic canvas taps: tapping the Memorial Stone opens Polaroids, tapping the ceramic bowl refills kibble, and tapping open grass calls Lilo or Cheeto.',
      'Integrated keyless Open-Meteo geolocation weather with automatic local-clock fallback, triggering rain-reactive SEEK_SHELTER / SHELTERED behaviors under the lantern-lit cedar gazebo and soothing filtered pink-noise rain in CozyAudio.',
      'Anchored affectionate progression around 24 deterministic concentric Forget-Me-Not flowers that bloom around the Memorial Stone every 3 pets (persisted in localStorage) and extended the calm aesthetic into glanceable Android home-screen widgets.',
    ],
    wireframeLabels: [
      'Outdoor Memorial Garden Sanctuary',
      'Cozy Cottage Interior',
      'Sanctuary Sky Forecast & Android Widgets',
    ],
    liveUrl: 'https://boostedbycaffeine.github.io/Lilo-s-Garden/',
    liveLabel: 'Visit Garden',
    repoUrl: 'https://github.com/BoostedByCaffeine/Lilo-s-Garden.git',
  },
  {
    id: 'project-aseet',
    index: '04',
    slug: 'aseet',
    title: 'aSEEt',
    tier: 'hobbyist',
    clientOrContext:
      'Zero-Build WebGL2 & Three.js (r170) 3D Asset Studio & Pre-Flight Optimizer',
    aspectRatio: '4:3',
    placeholderLabel: 'aSEEt — WebGL2 & Three.js 3D Asset Studio',
    placeholderTone: 'dark-graphite',
    iconType: 'grid-3x3',
    tags: ['Three.js r170', 'WebGL2', 'Vanilla ES Modules', 'File System API'],
    role: 'Tooling Designer & Agentic Builder',
    buildApproach:
      'Zero-Build Vanilla ES Modules, Client-Side WebGL2 Pipeline & Direct Disk FS · Agentic AI Implementation',
    stack: [
      'Three.js r170',
      'WebGL2',
      'Vanilla ES Modules',
      'File System API',
      'IndexedDB',
      'Tailwind CSS',
    ],
    summary:
      'A lightweight, zero-build, 100% client-side WebGL2 & Three.js (r170) 3D asset studio and pre-flight game optimizer—supporting 8 model and procedural JS formats, 7 shading modes, material-grouped mesh merging, an integrated JS Code Studio, GLB-to-JS converters, and live local folder watching.',
    problemStatement:
      'Built inside BoostedByCaffeine Studios to remove heavy DCC round-trips across Klasik 3D (faceted low-poly, retro nearest-neighbor pixelation, and wireframe checks) and Brewing Bad (emissive glow props, lab fog, animation playback, and procedural Three.js scripts), aSEEt evolved into a zero-build, purely static browser workstation. Every model, texture, and script runs locally in-memory via native WebGL2 with zero uploads, bundlers, or backend dependencies.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_7f14454e.webp',
      darkSrc: '/assets/aistudio/image_7f14454e.webp',
      alt: 'aSEEt obsidian WebGL2 3D Asset Studio showing a mounted local characters folder, batcher.glb rider model, live telemetry HUD, and retro/atmosphere inspector panels',
      caption: 'aSEEt — Zero-Build WebGL2 & Three.js (r170) 3D Asset Studio',
    },
    galleryScreens: [
      {
        id: 'aseet-workstation',
        index: '01',
        title: 'Full Workstation & Local Project Explorer',
        subtitle:
          'Obsidian 3-pane studio layout featuring Klasik3D, Brewing Bad, Neutral Studio, and Custom environment presets, File System Access API local folder mounting with live Watch auto-reload, smart WebGL2 IDLE throttling, retro pixel-scale filtering, atmospheric lab fog, and 1.75m human scale reference.',
        lightSrc: '/assets/aistudio/image_7f14454e.webp',
        darkSrc: '/assets/aistudio/image_7f14454e.webp',
        alt: 'aSEEt 3-pane workstation inspecting batcher.glb from a mounted local project folder with stylized retro render, atmosphere glow, backface culling, and viewport helper controls',
        orientation: 'landscape',
        width: 1917,
        height: 922,
      },
      {
        id: 'aseet-zen-diagnostics',
        index: '02',
        title: 'Zen View & Live WebGL2 Diagnostics HUD',
        subtitle:
          'Distraction-free Zen viewport (H) pairing 7 instant shading modes (PBR, Lit+Wire, Wire, Clay, Normals, UV Checker, Unlit), Perspective/Orthographic camera sync, axis presets (ISO/F/BK/L/R/T), interactive orientation gizmo, and live draw-call, triangle, vertex, bounding-box, and texture VRAM telemetry.',
        lightSrc: '/assets/aistudio/image_8a90bd69.webp',
        darkSrc: '/assets/aistudio/image_8a90bd69.webp',
        alt: 'aSEEt Zen View inspecting a KRAZY 8 character model with the 7 shading modes toolbar, orientation gizmo, and WebGL2 diagnostics HUD showing 55 FPS, 118 draw calls, 40,936 tris, and 7.3 MB texture VRAM',
        orientation: 'landscape',
        width: 1917,
        height: 920,
      },
      {
        id: 'aseet-js-code-studio',
        index: '03',
        title: 'JS Code Studio Scratchpad',
        subtitle:
          'Slide-over procedural Three.js editor supporting native ES module imports, global THREE injection, starter templates, instant Ctrl+Enter live viewport preview, Ctrl+S direct disk writes, and optional update(delta, elapsed) animation hooks.',
        lightSrc: '/assets/aistudio/image_3ad630b0.webp',
        darkSrc: '/assets/aistudio/image_3ad630b0.webp',
        alt: 'aSEEt slide-over JS Code Studio scratchpad with Open .js, Save .js, Save As, Run, Templates selector, and live Ctrl+Enter preview status bar',
        orientation: 'landscape',
        width: 1917,
        height: 912,
      },
      {
        id: 'aseet-export-pipeline',
        index: '04',
        title: 'Export & GLB-to-JS Conversion Pipeline',
        subtitle:
          'Unified export menu converting any loaded or optimized scene into baked Binary GLTF (.GLB) via GLTFExporter, Editable BufferGeometry (.JS), or Self-Contained Base64 GLB Modules (.JS) alongside transparent alpha PNG studio snapshots.',
        lightSrc: '/assets/aistudio/image_b6efabe6.webp',
        darkSrc: '/assets/aistudio/image_b6efabe6.webp',
        alt: 'aSEEt Export dropdown menu showing Binary GLTF Model (.GLB), Editable BufferGeometry (.JS), and Self-Contained GLB Module (.JS) conversion targets',
        orientation: 'landscape',
        width: 1912,
        height: 917,
      },
      {
        id: 'aseet-glb-to-geo-js',
        index: '05',
        title: 'GLB to Editable BufferGeometry JS Output',
        subtitle:
          'Automated static-mesh code generator outputting readable Three.js addMesh(...) BufferGeometry modules directly inside JS Code Studio, complete with high-poly budget advisories recommending Base64 GLB Modules when triangle counts exceed lightweight thresholds.',
        lightSrc: '/assets/aistudio/image_fcdd3ba4.webp',
        darkSrc: '/assets/aistudio/image_fcdd3ba4.webp',
        alt: 'aSEEt JS Code Studio displaying generated GLB to GEO JS programmatic BufferGeometry code and a high-poly advisory toast for 52,428 triangles',
        orientation: 'landscape',
        width: 1600,
        height: 767,
      },
    ],
    metrics: [
      {
        label: 'Zero Build',
        value: '0 Deps',
        detail: 'Pure static ES modules',
      },
      {
        label: 'Viewport Modes',
        value: '7 Modes',
        detail: 'PBR, Wire, Clay, UV, Normals',
      },
      {
        label: 'Input Formats',
        value: '8 Types',
        detail: 'GLB, FBX, OBJ, STL, PLY, JS',
      },
      {
        label: 'Smart Idle',
        value: '650ms',
        detail: 'GPU-friendly render sleep',
      },
    ],
    architectureHeading: 'Zero-Build Studio & Pipeline Architecture',
    architectureTag: 'Three.js r170 · WebGL2',
    architectureLayers: [
      {
        index: 'L1',
        name: 'Multi-Format Loaders & WebGL2 Diagnostics',
        summary:
          'Client-side parsing for .glb, .gltf, .obj/.mtl, .fbx, .stl, .ply, .hdr, and procedural .js/.mjs scripts with DRACOLoader (1.5.7), MeshoptDecoder, and KTX2Loader—paired with live FPS, draw-call, triangle/vertex, bounds, and texture VRAM instrumentation.',
      },
      {
        index: 'L2',
        name: 'Pre-Flight Optimizer & Transform Baker',
        summary:
          'Material-grouped static mesh merging via BufferGeometryUtils.mergeGeometries() (automatically preserving SkinnedMesh rigs), metric target height scaling, bottom-center Y=0 pivot grounding, 1.75m human silhouette reference, and GAME READY / MODERATE / HEAVY budget auditing.',
      },
      {
        index: 'L3',
        name: 'JS Code Studio & GLB-to-JS Exporters',
        summary:
          'In-browser procedural Three.js editor with ES module rewriting and update(delta, elapsed) playback, coupled with Binary .GLB export (GLTFExporter), Editable BufferGeometry .JS code generation, Self-Contained Base64 GLB ES Modules, and alpha PNG snapshots.',
      },
      {
        index: 'L4',
        name: 'Local Project FS, Watch Mode & Studio Profiles',
        summary:
          'File System Access API folder mounting with IndexedDB session reconnect, camera-preserving Watch auto-reload polling, 650ms smart IDLE GPU sleep throttling, and JSON-importable studio profiles spanning 6 tone mappers (AgX, ACESFilmic, Neutral, Cineon, Reinhard, Linear).',
      },
    ],
    uxDecisions: [
      'Structured the obsidian viewport around 7 single-key shading modes (1–7), magenta backface highlighting to expose inverted normals instantly, a 1.75m human scale reference silhouette, and a one-key Zen View (H) for full-bleed asset review.',
      'Engineered a Pre-Flight Game Optimizer that groups and merges static meshes by material via BufferGeometryUtils.mergeGeometries() while preserving rigged SkinnedMesh hierarchies, baking metric scale and bottom-center Y=0 pivots before .GLB export.',
      'Embedded a slide-over JS Code Studio with Ctrl+Enter live preview and dual GLB-to-JS converters (Editable BufferGeometry for lightweight procedural props vs. Self-Contained Base64 GLB Modules for textured or rigged assets) with automatic high-poly budget guidance.',
      'Integrated the File System Access API with IndexedDB handle persistence and camera-preserving Watch mode so editing a Blender export or procedural .js file on disk hot-reloads in the studio without losing orbit framing.',
      'Implemented 650ms smart IDLE GPU throttling whenever the camera and animation clips are stationary, alongside switchable Klasik3D, Brewing Bad, Neutral Studio, and Custom .json profiles covering 6 Three.js tone mappers and retro nearest-neighbor pixel scaling.',
    ],
    wireframeLabels: [
      'Full Workstation & Local Project Explorer',
      'Zen View & Live WebGL2 Diagnostics HUD',
      'JS Code Studio & GLB-to-JS Pipeline',
    ],
    liveUrl: 'https://boostedbycaffeine.github.io/aSEEt-/',
    liveLabel: 'Launch App',
    liveStatusLabel: 'Live Web Tool',
    repoUrl: 'https://github.com/BoostedByCaffeine/aSEEt-.git',
  },
  {
    id: 'design-school-magazine',
    index: '01',
    designIndex: '01',
    slug: 'school-magazine-editorial',
    title: 'INFLUENCE Magazine — Issue No. 6',
    tier: 'design',
    designCategory: 'editorial-print',
    clientOrContext:
      'G6 PPC Midterms Magazine · Issue No. 6 · March 2025 · Culture & Advocacy',
    aspectRatio: '4:3',
    placeholderLabel: 'INFLUENCE Issue No. 6 · Editorial Print',
    placeholderTone: 'light-gray',
    iconType: 'book-open',
    tags: ['Editorial Print', 'Magazine Layout', 'Typography', 'Art Direction'],
    role: 'Layout Artist & Editorial Designer',
    buildApproach:
      'Editorial Grid Composition, Visual Contrast & Print-Ready Issue Layout',
    stack: ['Editorial Layout', 'Typography', 'Print Grid', 'Photo Direction'],
    summary:
      'Editorial art direction and layout for Issue No. 6 of INFLUENCE (March 2025), examining how social media shapes Philippine culture, body positivity, SOGIE, and women empowerment.',
    problemStatement:
      'Midterm editorial issues require cohesive visual pacing so multi-author advocacy essays feel unified rather than stitched together. INFLUENCE establishes crisp serif mastheads, vertical strip directory navigation, and high-contrast asymmetric spreads across its cover, contents index, and feature pages.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_2a4b7bdb.webp',
      darkSrc: '/assets/aistudio/image_2a4b7bdb.webp',
      alt: 'INFLUENCE Issue No. 6 March 2025 magazine cover featuring a classical marble sculpture reading a laptop over crumpled paper grain',
      caption: 'INFLUENCE Magazine — Issue No. 6 (G6 PPC Midterms · March 2025)',
      width: 502,
      height: 657,
      fit: 'contain',
    },
    editorialSpecs: {
      role: 'Layout Artist & Editorial Designer',
      tooling: 'Editorial Page Layout, Typography & Photo Compositing',
      gridTypography:
        'Modular vertical strip contents index · High-contrast serif display mastheads paired with uppercase geometric sans feature blocks',
      publicationContext:
        'G6 PPC Midterms Magazine: INFLUENCE · Issue No. 6 (March 2025)',
    },
    spreads: [
      {
        id: 'mag-cover',
        index: '01',
        label: 'Cover',
        title: 'INFLUENCE — Transforming Culture and Advocacy (Issue No. 6)',
        caption:
          'Front cover composition juxtaposing a classical marble bust at a laptop over tactile paper grain, anchored by bold serif display lettering, Issue No. 6 folio (March 2025), and print barcode.',
        imageSrc: '/assets/aistudio/image_2a4b7bdb.webp',
        alt: 'INFLUENCE Issue No. 6 magazine cover with classical marble bust and laptop',
        aspectRatio: '3:4',
        orientation: 'portrait',
        width: 502,
        height: 657,
      },
      {
        id: 'mag-toc',
        index: '02',
        label: 'Contents',
        title: 'Find Inside — Table of Contents',
        caption:
          'Five-column vertical photographic strip directory indexing Philippine Culture (01), Body Positivity (03), SOGIE (04), Women Empowerment (06), and Gender Equality (08).',
        imageSrc: '/assets/aistudio/image_9bb7c0d1.png',
        alt: 'INFLUENCE Table of Contents page displaying five numbered photographic strips from 01 to 08',
        aspectRatio: '3:4',
        orientation: 'portrait',
        width: 500,
        height: 650,
      },
      {
        id: 'mag-feature-06',
        index: '03',
        label: 'Page 06',
        title: 'Effects of Social Media in Women Empowerment',
        caption:
          'Feature page (written by Ella Kim Magalona & Lea Jean Camaing) pairing an asymmetric split-color portrait band with uppercase body copy and a framed bottom pull-quote.',
        imageSrc: '/assets/aistudio/image_0674c914.webp',
        alt: 'Page 06 feature layout titled Effects of Social Media in Women Empowerment with cut-out portrait and pull quote',
        aspectRatio: '3:4',
        orientation: 'portrait',
        width: 505,
        height: 648,
      },
    ],
    uxDecisions: [
      'Juxtaposed classical marble imagery with modern digital hardware on the cover to establish the issue theme—how digital influence reshapes cultural advocacy.',
      'Structured the Table of Contents as five aligned vertical photo slices paired with tabular page numbers (01, 03, 04, 06, 08) for immediate visual scanning.',
      'Balanced heavy photographic cut-outs on interior feature pages against clean margin breathing room and anchored pull-quote rules.',
    ],
    wireframeLabels: [
      'Issue No. 6 Cover Plate',
      'Find Inside — Table of Contents',
      'Page 06 — Women Empowerment Feature',
    ],
    liveUrl:
      'https://drive.google.com/drive/folders/1Ym92boVHJiyhFJeT_48Av7RLaDPvFYNw?usp=sharing',
    liveLabel: 'Open Magazine Drive',
  },
  {
    id: 'design-figma-01',
    index: '02',
    designIndex: '02',
    slug: 'figma-uiux-template-01',
    title: 'Philippine Landmarks — Carousel Study (2024)',
    tier: 'design',
    designCategory: 'figma-uiux',
    clientOrContext: 'Figma Interactive Destination Carousel Study (Slide Study) · 2024',
    aspectRatio: '4:3',
    placeholderLabel: 'Philippine Landmarks — Carousel Study (2024)',
    placeholderTone: 'mid-gray',
    iconType: 'figma',
    tags: ['Figma UI/UX', 'Smart Animate', 'Carousel', 'Prototype'],
    role: 'UI/UX Designer',
    buildApproach:
      'Full-Bleed Scenic Transitions, Tonal Sync & Smart Animate Deck',
    stack: ['Figma', 'Smart Animate', 'Auto Layout', 'Interactive Prototype'],
    summary:
      'Interactive Figma carousel study highlighting Philippine natural landmarks (Chocolate Hills & Mayon Volcano) with full-bleed backdrop swaps and synchronized card deck motion.',
    problemStatement:
      'Static travel hero banners rarely communicate spatial depth or destination atmosphere. Built as a 2024 Figma Slide Study, this prototype explores fluid Smart Animate transitions between full-viewport scenic photography, tonal button accents derived from each landscape, and an overlapping horizontal card rail.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_c1b7b34f.webp',
      darkSrc: '/assets/aistudio/image_c1b7b34f.webp',
      alt: 'Philippine Landmarks Carousel Study 2024 Figma prototype displaying Chocolate Hills full-bleed hero, bold display typography, and destination card rail',
      caption: 'Philippine Landmarks — Carousel Study (2024) · Chocolate Hills Frame',
      width: 1798,
      height: 910,
    },
    galleryScreens: [
      {
        id: 'slide-study-chocolate-hills',
        index: '01',
        title: 'Chocolate Hills — Active Slide Frame',
        subtitle:
          'Full-bleed opening view with bold uppercase display typography, dark gradient scrim for body copy contrast, Explore Now CTA + bookmark button, 4-dot progress indicator, and preview cards.',
        lightSrc: '/assets/aistudio/image_c1b7b34f.webp',
        darkSrc: '/assets/aistudio/image_c1b7b34f.webp',
        alt: 'Chocolate Hills slide frame in Philippine Landmarks Carousel Study 2024 Figma prototype',
        orientation: 'landscape',
        width: 1798,
        height: 910,
      },
      {
        id: 'slide-study-mayon',
        index: '02',
        title: 'Mayon Volcano — Tonal Backdrop Transition',
        subtitle:
          'Animated next state shifting both the backdrop photograph and warm dusk button palette dynamically as Mayon Volcano moves into the active framed card.',
        lightSrc: '/assets/aistudio/image_21a9c383.webp',
        darkSrc: '/assets/aistudio/image_21a9c383.webp',
        alt: 'Mayon Volcano slide frame showing synchronized dusk color accent and rotated card queue',
        orientation: 'landscape',
        width: 1795,
        height: 900,
      },
    ],
    prototype: {
      embedUrl:
        'https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Fproto%2FZAic5BLAW3x0x69l4SORgo%2FSlide-study%3Fnode-id%3D6-451%26p%3Df%26t%3D1kee5hXqkrBTTfM3-1%26scaling%3Dmin-zoom%26content-scaling%3Dfixed%26page-id%3D0%253A1',
      externalUrl:
        'https://www.figma.com/proto/ZAic5BLAW3x0x69l4SORgo/Slide-study?node-id=6-451&p=f&t=1kee5hXqkrBTTfM3-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1',
      providerLabel: 'Figma Interactive Prototype',
      placeholderToken: 'Figma · Slide Study (2024)',
      statusNote:
        'Interactive Smart Animate prototype hosted on Figma (click Load Interactive Prototype above or Open in Figma).',
    },
    uxDecisions: [
      'Grounded bold white headline legibility over busy scenic photography using a calibrated lower vertical dark vignette.',
      'Synchronized foreground CTA surface colors to echo the dominant atmospheric tone of each selected landmark.',
      'Used an active white-bordered foreground card scale cue alongside bottom dot indicators to orient users inside the deck.',
    ],
    wireframeLabels: [
      'Chocolate Hills — Active Frame',
      'Mayon Volcano — Animated State',
    ],
    liveUrl:
      'https://www.figma.com/proto/ZAic5BLAW3x0x69l4SORgo/Slide-study?node-id=6-451&p=f&t=1kee5hXqkrBTTfM3-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1',
    liveLabel: 'Open in Figma',
  },
  {
    id: 'design-figma-02',
    index: '03',
    designIndex: '03',
    slug: 'figma-uiux-template-02',
    title: 'Jujutsu Kaisen Themed Slide Study (2024)',
    tier: 'design',
    designCategory: 'figma-uiux',
    clientOrContext: 'Figma Character Spotlight Carousel Experiment · 2024',
    aspectRatio: '4:3',
    placeholderLabel: 'JJK Slide Study (2024) — Figma Prototype',
    placeholderTone: 'soft-gray',
    iconType: 'figma',
    tags: ['Figma UI/UX', 'Character UI', 'Smart Animate', 'Prototype'],
    role: 'UI/UX Designer',
    buildApproach:
      'Themed Character Cards, Serif Display Contrast & Figma Smart Animate',
    stack: ['Figma', 'Smart Animate', 'Editorial Serif', 'Prototyping'],
    summary:
      'Anime-themed Figma slide prototype spotlighting Jujutsu Kaisen special grade sorcerers through layered artwork backdrops, high-contrast serif titles, and interactive card swapping.',
    problemStatement:
      'Extending the slide-deck motion study into stylized character UI, this prototype experiments with contrasting anime illustrations, dark atmospheric overlays, and crisp editorial typography across Satoru Gojo, Yuji Itadori, Sukuna, and Yuta Okkotsu states.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_2f80e61a.webp',
      darkSrc: '/assets/aistudio/image_2f80e61a.webp',
      alt: 'Jujutsu Kaisen Themed Slide Study 2024 Figma prototype featuring Satoru Gojo artwork and interactive card carousel',
      caption: 'Jujutsu Kaisen Slide Study (2024) — Satoru Gojo Spotlight',
      width: 1802,
      height: 1025,
    },
    galleryScreens: [
      {
        id: 'jjk-gojo-slide',
        index: '01',
        title: 'Satoru Gojo — Primary Spotlight State',
        subtitle:
          'Pairs high-impact serif display lettering and concise lore summary with a teal Explore button, glowing portrait card, and queued red Sukuna preview frame.',
        lightSrc: '/assets/aistudio/image_2f80e61a.webp',
        darkSrc: '/assets/aistudio/image_2f80e61a.webp',
        alt: 'Satoru Gojo active slide inside Jujutsu Kaisen Themed Slide Study prototype',
        orientation: 'landscape',
        width: 1802,
        height: 1025,
      },
      {
        id: 'jjk-yuta-slide',
        index: '02',
        title: 'Yuta — Synchronized Backdrop & Nav Header',
        subtitle:
          'Advancing the deck updates the full-bleed background illustration, swaps header links (Discover, Contents, About) with the AV emblem, and elevates Yuta into the active frame.',
        lightSrc: '/assets/aistudio/image_7df0eb5e.webp',
        darkSrc: '/assets/aistudio/image_7df0eb5e.webp',
        alt: 'Yuta character frame in Jujutsu Kaisen Slide Study with AV header monogram',
        orientation: 'landscape',
        width: 1807,
        height: 1010,
      },
    ],
    prototype: {
      embedUrl:
        'https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Fproto%2FH07hfZouDFlkUxCNfh2AU9%2FSide-project%3Ft%3D82v5wqsQtkgRejwa-1%26scaling%3Dmin-zoom%26content-scaling%3Dfixed%26page-id%3D0%253A1%26node-id%3D4-2%26starting-point-node-id%3D4%253A2',
      externalUrl:
        'https://www.figma.com/proto/H07hfZouDFlkUxCNfh2AU9/Side-project?t=82v5wqsQtkgRejwa-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1&node-id=4-2&starting-point-node-id=4%3A2',
      providerLabel: 'Figma Interactive Prototype',
      placeholderToken: 'Figma · JJK Slide Study (2024)',
      statusNote:
        'Interactive character slide prototype hosted on Figma (click Load Interactive Prototype above or Open in Figma).',
    },
    uxDecisions: [
      'Balanced dense illustrated backgrounds with soft left-side charcoal gradients so body paragraphs remain clear and legible.',
      'Reused modular card geometry while adapting accent hues cleanly to each character’s palette.',
      'Prototyped bidirectional slide transitions with Figma Smart Animate and anchored dot pagination.',
    ],
    wireframeLabels: [
      'Satoru Gojo — Spotlight Frame',
      'Yuta — Nav & Card Transition',
    ],
    liveUrl:
      'https://www.figma.com/proto/H07hfZouDFlkUxCNfh2AU9/Side-project?t=82v5wqsQtkgRejwa-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1&node-id=4-2&starting-point-node-id=4%3A2',
    liveLabel: 'Open in Figma',
  },
  {
    id: 'design-figma-03',
    index: '04',
    designIndex: '04',
    slug: 'figma-uiux-template-03',
    title: 'HCI Finals Project: ELYU TRAVELS (2024)',
    tier: 'design',
    designCategory: 'figma-uiux',
    clientOrContext: 'Human-Computer Interaction Finals Prototype · 2024',
    aspectRatio: '4:3',
    placeholderLabel: 'ELYU TRAVELS (2024) — HCI Figma Prototype',
    placeholderTone: 'light-gray',
    iconType: 'figma',
    tags: ['Figma UI/UX', 'HCI Finals', 'Booking Flow', 'Prototype'],
    role: 'UI/UX Designer',
    buildApproach:
      'End-to-End Destination Discovery, Property Detail & Booking Flow',
    stack: ['Figma', 'HCI Ergonomics', 'Search Filtering', 'Interactive Flow'],
    summary:
      'Human-Computer Interaction finals UI/UX prototype for ELYU TRAVELS—covering coastal destination discovery, search filtering, multi-photo listing detail, and reservation checkout.',
    problemStatement:
      'Designed as an end-to-end HCI course capstone prototype, ELYU TRAVELS streamlines domestic beach stay booking across Philippine destinations—guiding travelers seamlessly from landing overview and searchable regional filters into Casa Del Mar inspection and instant booking.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_94bcf5f8.webp',
      darkSrc: '/assets/aistudio/image_94bcf5f8.webp',
      alt: 'ELYU TRAVELS 2024 HCI Finals Figma prototype landing page over ocean wave framing',
      caption: 'ELYU TRAVELS (2024) — HCI Finals Booking Prototype',
      width: 1793,
      height: 923,
    },
    galleryScreens: [
      {
        id: 'elyu-hero-landing',
        index: '01',
        title: 'Landing Page & Brand Navigation',
        subtitle:
          'Top bar navigation (Home, Travel Types, Destinations, About Us, Sign In) paired with bold introductory hero typography and booking credibility indicators.',
        lightSrc: '/assets/aistudio/image_94bcf5f8.webp',
        darkSrc: '/assets/aistudio/image_94bcf5f8.webp',
        alt: 'ELYU TRAVELS landing screen showing headline, navigation bar, and travel metrics',
        orientation: 'landscape',
        width: 1793,
        height: 923,
      },
      {
        id: 'elyu-destinations-grid',
        index: '02',
        title: 'Destinations Search & Regional Grid',
        subtitle:
          'Centered destination search pill and region dropdown paired with a 4-column card grid (Nasugbu, General Luna, Malay, Mabini) showing distances, nightly PHP rates, and discount tags.',
        lightSrc: '/assets/aistudio/image_673fdb73.webp',
        darkSrc: '/assets/aistudio/image_673fdb73.webp',
        alt: 'ELYU TRAVELS destinations grid with search input and Philippine coastal stay listings',
        orientation: 'landscape',
        width: 1807,
        height: 923,
      },
      {
        id: 'elyu-property-overview',
        index: '03',
        title: 'Casa Del Mar — Listing & Photo Bento',
        subtitle:
          'Detail page displaying a 5-photo architectural gallery mosaic, guest/bedroom capacity specs, 4.6 review badge, nightly PHP rate, and sleeping quarters preview.',
        lightSrc: '/assets/aistudio/image_41069411.webp',
        darkSrc: '/assets/aistudio/image_41069411.webp',
        alt: 'Casa Del Mar listing detail screen with 5-photo gallery and bedroom layout cards',
        orientation: 'landscape',
        width: 1755,
        height: 917,
      },
      {
        id: 'elyu-booking-amenities',
        index: '04',
        title: 'Reservation Card, Amenities & Host Info',
        subtitle:
          'Sticky reservation panel with guest selector and Book Now button beside a scannable iconographic amenities matrix and verified host card.',
        lightSrc: '/assets/aistudio/image_9f30f8ca.webp',
        darkSrc: '/assets/aistudio/image_9f30f8ca.webp',
        alt: 'Casa Del Mar booking panel, amenities list, and host details section in ELYU TRAVELS',
        orientation: 'landscape',
        width: 1792,
        height: 912,
      },
    ],
    prototype: {
      embedUrl:
        'https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Fproto%2FC6031aq2LdntSxJjrJDMyp%2FELYU-TRAVELS-PROTOTYPE%3Ft%3DP802c6Z2Ay4IJhTa-1%26scaling%3Dmin-zoom%26content-scaling%3Dfixed%26page-id%3D0%253A1%26node-id%3D1-4%26starting-point-node-id%3D1%253A4',
      externalUrl:
        'https://www.figma.com/proto/C6031aq2LdntSxJjrJDMyp/ELYU-TRAVELS-PROTOTYPE?t=P802c6Z2Ay4IJhTa-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1&node-id=1-4&starting-point-node-id=1%3A4',
      providerLabel: 'Figma Interactive Prototype',
      placeholderToken: 'Figma · ELYU TRAVELS (2024)',
      statusNote:
        'Interactive HCI travel booking prototype hosted on Figma (click Load Interactive Prototype above or Open in Figma).',
    },
    uxDecisions: [
      'Applied progressive disclosure from broad regional browse cards down into the 5-image Casa Del Mar mosaic and pre-charge reservation calculator.',
      'Surfaced transparent PHP nightly rates, distance indicators, and capacity counts directly on listing cards to reduce comparison friction.',
      'Grouped amenities into two balanced columns paired with host response transparency to build booking confidence.',
    ],
    wireframeLabels: [
      'Landing Hero & Nav Bar',
      'Destinations Search & Grid',
      'Casa Del Mar Listing & Booking',
    ],
    liveUrl:
      'https://www.figma.com/proto/C6031aq2LdntSxJjrJDMyp/ELYU-TRAVELS-PROTOTYPE?t=P802c6Z2Ay4IJhTa-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1&node-id=1-4&starting-point-node-id=1%3A4',
    liveLabel: 'Open in Figma',
  },
  {
    id: 'design-frontend-prototype-01',
    index: '05',
    designIndex: '05',
    slug: 'frontend-prototype-study',
    title: 'GNAILED (Grailed-Inspired Prototype)',
    tier: 'design',
    designCategory: 'frontend-prototype',
    clientOrContext:
      'Pre-Loved Luxury & Archive Streetwear Storefront Prototype',
    aspectRatio: '4:3',
    placeholderLabel: 'GNAILED — Frontend Marketplace Prototype',
    placeholderTone: 'dark-graphite',
    iconType: 'layout-template',
    tags: ['Frontend Prototype', 'HTML/CSS/JS', 'E-Commerce UI', 'Dark Mode'],
    role: 'UI/UX Designer & Frontend Prototyper',
    buildApproach:
      'Obsidian Streetwear Storefront, Brand Catalog & Quick-View Cards',
    stack: ['HTML', 'CSS', 'JavaScript', 'Responsive UI', 'Editorial Serif'],
    summary:
      'Grailed-inspired frontend storefront prototype for authenticated pre-loved luxury streetwear—combining obsidian editorial typography, brand catalog shelves, zoom-inset product cards, and authenticity value tabs.',
    problemStatement:
      'Secondary luxury fashion marketplaces often clutter pages with competing banners and low-contrast product specs. GNAILED prototypes an obsidian editorial storefront pairing stark monochrome framing and crisp crimson actions with transparent condition grading, SKU indexing, and multi-point authentication storytelling.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_a4f10be0.webp',
      darkSrc: '/assets/aistudio/image_a4f10be0.webp',
      alt: 'GNAILED Grailed-inspired storefront hero featuring Chrome Hearts hoodies, bold serif display title Luxury Reimagined Pre-Loved, and crimson primary CTA',
      caption: 'GNAILED — Grailed-Inspired Pre-Loved Luxury Storefront',
      width: 1902,
      height: 916,
    },
    galleryScreens: [
      {
        id: 'gnailed-hero',
        index: '01',
        title: 'Storefront Hero & Editorial Navigation',
        subtitle:
          'Full-bleed Chrome Hearts garment collage behind a minimal black navigation bar (Home, About, Services, Contact, theme toggle), high-contrast serif headline, and Shop New Arrivals CTA.',
        lightSrc: '/assets/aistudio/image_a4f10be0.webp',
        darkSrc: '/assets/aistudio/image_a4f10be0.webp',
        alt: 'GNAILED storefront hero page with Chrome Hearts apparel backdrop and serif heading',
        orientation: 'landscape',
        width: 1902,
        height: 916,
      },
      {
        id: 'gnailed-brand-curation',
        index: '02',
        title: 'Authentication Checklist & Shop Tees by Brand',
        subtitle:
          'Curated, authenticated overview beside textured sleeve detail photography and a 4-column designer showcase (Chrome Hearts, AMI Paris, Polo Ralph Lauren, Louis Vuitton).',
        lightSrc: '/assets/aistudio/image_c62dd677.png',
        darkSrc: '/assets/aistudio/image_c62dd677.png',
        alt: 'GNAILED brand catalog page showing Chrome Hearts, AMI Paris, Polo Ralph Lauren, and Louis Vuitton sections',
        orientation: 'portrait',
        width: 760,
        height: 912,
      },
      {
        id: 'gnailed-quick-view',
        index: '03',
        title: 'Archive Product Card & Detail Inset',
        subtitle:
          'Monospace product tile (CH x BAPE Collab Tee · ₱8,500 · Size L · 9.5/10 · GNL-CH01) pairing a magnified chest-print zoom inset with a crisp red Quick View bar.',
        lightSrc: '/assets/aistudio/image_0cd7195d.png',
        darkSrc: '/assets/aistudio/image_0cd7195d.png',
        alt: 'GNAILED CH x BAPE Collab Tee product card with magnified crest detail and Quick View action',
        orientation: 'portrait',
        width: 340,
        height: 492,
      },
      {
        id: 'gnailed-about-values',
        index: '04',
        title: 'Our Story & Authentication Value Tabs',
        subtitle:
          'Two-column editorial brand narrative above interactive tab panels (Authenticity, Sustainability, Community, Quality) detailing 4-step garment inspection guarantees.',
        lightSrc: '/assets/aistudio/image_490b57ab.png',
        darkSrc: '/assets/aistudio/image_490b57ab.png',
        alt: 'GNAILED Our Story and What We Stand For interactive authenticity value tabs',
        orientation: 'portrait',
        width: 786,
        height: 917,
      },
    ],
    uxDecisions: [
      'Anchored the storefront on an obsidian surface with high-contrast serif display headings and restrained crimson accents strictly for primary shopping actions and active nav indicators.',
      'Embedded magnified garment-detail insets, condition grades (9.5/10), and monospace SKU codes (GNL-CH01) directly onto catalog cards to accelerate buyer trust.',
      'Organized brand provenance commitments into interactive tabbed pillars (Authenticity, Sustainability, Community, Quality) rather than wall-of-text paragraphs.',
    ],
    wireframeLabels: [
      'Storefront Hero & Editorial Nav',
      'Shop Tees by Brand',
      'Quick View Card & Authentication',
    ],
    repoUrl: 'https://github.com/BoostedByCaffeine/GNAILED.git',
  },
];

export const WORKFLOW_SKILLS: string[] = [
  'HTML',
  'CSS',
  'JavaScript',
  'Bootstrap 5',
  'Tailwind CSS',
  'Figma',
  'UI/UX Systems',
  'Next.js',
  'Three.js',
  'WebGL2 / WebGPU Exploration',
  'PHP/MySQL',
];
