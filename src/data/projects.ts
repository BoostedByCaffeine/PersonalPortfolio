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
  orientation?: 'landscape' | 'portrait' | 'square';
  width?: number;
  height?: number;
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
  architectureHeading?: string;
  architectureTag?: string;
  architectureLayers?: ProjectArchitectureLayer[];
  liveUrl?: string;
  liveLabel?: string;
  repoUrl?: string;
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
    title: 'Klasik 3D: Garage Garden Cafe',
    tier: 'hobbyist',
    clientOrContext:
      'First-Person 3D Barista Simulator & Interactive Audio Hangout (v2.5.0 · Build 250)',
    aspectRatio: '4:3',
    placeholderLabel: 'Klasik 3D: Garage Garden Cafe — WebGL2 Preview',
    placeholderTone: 'mid-gray',
    iconType: 'box',
    tags: ['Three.js', 'WebGL2', 'Web Audio', 'PWA & Android APK'],
    role: 'Solo Designer, 3D Artist & Creative Engineer',
    buildApproach:
      'Procedural Three.js World, Custom Web Audio Synth & Multi-Platform PWA/APK Pipeline',
    stack: [
      'React 19',
      'TypeScript',
      'Three.js',
      'Web Audio API',
      'PWA',
      'Capacitor Android',
    ],
    summary:
      'A stylized low-poly first-person 3D barista simulator, cozy cafe management game, and interactive audio hangout built with React, TypeScript, and Three.js—playable across desktop browsers, iOS Safari, installable PWAs, and signed Android APKs.',
    problemStatement:
      'Born as a personal gift centered around tactile barista rhythm, a classic red 1990 Mazda Miata MX-5, cafe cats in custom outfits, and peaceful world sceneries, Klasik 3D grew into a deep deterministic 3D simulation. The engineering challenge was delivering smooth 6-station first-person brewing, 9 living indoor-outdoor 3D biomes, conformal cat cosmetics, offline procedural audio, full-bleed iOS Safari viewport handling, and signed in-place Android APK updates inside a fast, zero-dependency low-poly WebGL bundle.',
    heroMedia: {
      lightSrc: '/assets/aistudio/image_6be637b5.png',
      darkSrc: '/assets/aistudio/image_6be637b5.png',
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
        lightSrc: '/assets/aistudio/image_6be637b5.png',
        darkSrc: '/assets/aistudio/image_6be637b5.png',
        alt: 'Klasik 3D title screen showing the Garage Garden Cafe entrance and red 1990 Mazda Miata MX-5',
      },
      {
        id: 'klasik-barista-counter',
        index: '02',
        title: '6-Station First-Person Barista Counter',
        subtitle:
          'C1-continuous camera navigation across Pastry Case, Orders, Espresso Bar, Milk & Tea, Serve Counter, and Audio Deck—supporting both HUD controls and direct 3D object raycasting in Realism Mode across 16 craft drinks and 3 pastries.',
        lightSrc: '/assets/aistudio/image_d38ae64b.png',
        darkSrc: '/assets/aistudio/image_d38ae64b.png',
        alt: 'First-person barista counter in Klasik 3D showing waiting patrons, order tickets, recipe book POS, pastry case, grinder, and espresso machine',
      },
      {
        id: 'klasik-cats-wardrobe',
        index: '03',
        title: 'Cafe Cats & Conformal 3D Wardrobe',
        subtitle:
          '12 unique adoptable and unlockable cafe cats (from Champy to Lilo and secret Tisay) paired with 25 adaptive cosmetics across 5 slots, including the meta-unlocked Skeleton T-Rex Costume fitted via ray-ellipsoid fur-clearance math.',
        lightSrc: '/assets/aistudio/image_0ed2291b.png',
        darkSrc: '/assets/aistudio/image_0ed2291b.png',
        alt: 'Champy the cafe cat wearing the Skeleton T-Rex Costume on the counter bed with the 360-degree Wardrobe customization drawer open',
      },
      {
        id: 'klasik-supply-phone',
        index: '04',
        title: 'Klasik Express Barista Supply Phone',
        subtitle:
          'Diegetic in-shift mobile supply interface managing City Delivery Scooter restocks, overflow 2x inventory caps for beans, milk, syrups, and cups, active cat perks, and direct street grocery access.',
        lightSrc: '/assets/aistudio/image_ac2cfbe5.png',
        darkSrc: '/assets/aistudio/image_ac2cfbe5.png',
        alt: 'Klasik Express Barista Supply Phone overlay inside Klasik 3D managing beans, milk, syrups, and cups inventory restocks',
      },
      {
        id: 'klasik-busy-street',
        index: '05',
        title: 'Step Outside Overlook — The Busy Street',
        subtitle:
          'Outdoor Porch, Scenic Overlook, and Look Back camera system framing the living cafe facade, parked delivery scooter, indoor Miata showroom bay, sidewalk obstacle-avoiding pedestrians, and neighborhood street traffic.',
        lightSrc: '/assets/aistudio/image_620bd4ed.png',
        darkSrc: '/assets/aistudio/image_620bd4ed.png',
        alt: 'Outdoor street view looking back at the Klasik 3D Garage Garden Cafe facade with parked red delivery scooter and indoor Miata',
      },
      {
        id: 'klasik-sceneries-catalog',
        index: '06',
        title: '9 Living 3D Sceneries & Upgrades Catalog',
        subtitle:
          'Progression hub spanning 9 global 3D biomes (from Mayon Volcano and Tagaytay Ridges to Kyoto, Rio, Paris, Swiss Alps, and Mt. Everest), 6 architectural interior themes, weather-reactive patron outfits, and $50K Golden Espresso unlocks.',
        lightSrc: '/assets/aistudio/image_fb12ecab.png',
        darkSrc: '/assets/aistudio/image_fb12ecab.png',
        alt: 'Klasik 3D Cafe Upgrades and 9 Living 3D Outdoor Views catalog modal showing sceneries, outfits, cafe cats, and skins tabs',
      },
      {
        id: 'klasik-brazilian-favela',
        index: '07',
        title: 'Brazilian Favela Hillside Overlook',
        subtitle:
          'Rio-inspired 3D outdoor scenery featuring sun-drenched terraced homes, colorful ~32-step mosaic hillside stairways with step-synced NPC climbs, street ambiance, and live time-of-day lighting.',
        lightSrc: '/assets/aistudio/image_7ea66c7e.png',
        darkSrc: '/assets/aistudio/image_7ea66c7e.png',
        alt: 'Brazilian Favela outdoor overlook in Klasik 3D featuring colorful mosaic stairways, terraced houses, and street performer with boombox',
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
        value: '16 + 3',
        detail: 'Drinks & artisan pastries',
      },
      {
        label: 'Cats & Gear',
        value: '12 / 25',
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
    role: 'Solo Designer & Creative Developer',
    buildApproach:
      'Zero-Dependency Single-File Canvas Engine, CozyAudio Synth & Companion Widgets',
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
      lightSrc: '/assets/aistudio/image_5c2426b0.png',
      darkSrc: '/assets/aistudio/image_5c2426b0.png',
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
        lightSrc: '/assets/aistudio/image_5c2426b0.png',
        darkSrc: '/assets/aistudio/image_5c2426b0.png',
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
        lightSrc: '/assets/aistudio/image_d7ae4355.png',
        darkSrc: '/assets/aistudio/image_d7ae4355.png',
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
        lightSrc: '/assets/aistudio/image_456ecc32.png',
        darkSrc: '/assets/aistudio/image_456ecc32.png',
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
        lightSrc: '/assets/aistudio/image_1845aded.png',
        darkSrc: '/assets/aistudio/image_1845aded.png',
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
        lightSrc: '/assets/aistudio/image_57f2ec85.png',
        darkSrc: '/assets/aistudio/image_57f2ec85.png',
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
