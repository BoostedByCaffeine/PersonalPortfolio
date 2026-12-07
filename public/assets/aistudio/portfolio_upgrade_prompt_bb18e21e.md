# Portfolio Refinement & Design/Editorial Expansion Prompt

Act as a senior frontend engineer and editorial UI/UX designer. Refactor my existing personal portfolio while strictly preserving its core visual identity: **Monochrome Editorial Workbench** (matte off-black, warm paper off-white, 1px hairline borders, grotesque sans + monospace metadata, `</>` to `AV` logo morph, and the slide-over case study drawer).

Do **not** add neon gradients, decorative icon boxes, percentage skill bars, or marketing buzzwords. Keep all copy direct, grounded, and honest.

---

## 1. Reorder Page Flow & Navigation (Work Before Bio)
Update the vertical section order and matching top navigation links so visitors see shipped work immediately after the Hero:
1. `01.` **Hero / Intro**
2. `02.` **Main Project** (BloomHub)
3. `03.` **Hobbyist Projects** (Klasik 3D, Lilo's Garden, aSEEt)
4. `04.` **Design & Editorial** *(New section for School Magazine & Figma UI/UX works)*
5. `05.` **Bio, Stack & GitHub**
6. `06.` **E-Certificates** *(Compacted index table)*
7. **Footer / Contact**

Update all section index numbers (`01.` through `06.`) and navbar scroll-spy anchors to match this new order.

---

## 2. Hero Section Refinements
- **Copy cleanup:** Replace stiff, buzzword-heavy phrasing like *"where editorial restraint meets spatial engineering"* with plain, direct copy (e.g., *"Building full-stack web systems, tactile UI/UX, and interactive 3D experiences."*).
- **3D Canvas:** Keep the WebGL container clean and isolated so I can easily swap the current faceted wireframe orb for my custom `.glb` 3D avatar model. Remove unnecessary floating particles/debris around the centerpiece so the silhouette stays crisp.

---

## 3. Main Project (BloomHub) Update
- Update my role in both the main card and the slide-over drawer from `"Co-Researcher, UI/UX Designer & Systems Architect"` to:
  `"Lead Developer, UI/UX Designer & Systems Architect"` (or `"Co-Researcher, Lead Developer & UI/UX Designer"`).

---

## 4. Hobbyist Projects Grid Fix
- **Remove washed-out default opacity:** All three project cards (`Klasik 3D`, `Lilo's Garden`, `aSEEt`) must render at `opacity: 1` by default so the pixel art and 3D renders stay vibrant and legible.
- **Subtle hover focus (desktop only):** Optionally, when hovering over one card on desktop (`@media (hover: hover)`), gently dim non-hovered sibling cards to `opacity: 0.78` with a smooth transition.

---

## 5. New Section: `04. Design & Editorial` (School Magazine & Figma Works)
Create a dedicated section between **Hobbyist Projects** and **Bio** that matches the existing hairline editorial grid and reuses the **same slide-over drawer component** used for BloomHub.

### Layout & Filtering
- Include clean, minimal filter tabs above the grid: `All` · `Editorial Print` · `UI/UX & Figma` (or display as a balanced 2- or 3-column editorial card grid).
- Each card should show:
  - Crisp static preview image (no heavy iframes on initial page load).
  - Index number, title, short 1-line summary, category tag (`Editorial Print` or `Figma UI/UX`), and an `Inspect ↗` trigger.

### Slide-Over Drawer Behavior for These Works
1. **School Magazine Entry (Editorial Print):**
   - Add a clean **Spread Viewer** inside the drawer (Cover + 3–4 interior spreads using high-res PNG/WebP images with Previous/Next spread controls or vertical editorial scroll).
   - Include a compact metadata block: Role (e.g., Layout Artist / Editorial Designer), Tooling, Grid/Typography notes, and Publication Context.
2. **Figma UI/UX Entries:**
   - Default to static high-res screen exports inside the drawer (`Screens` tab) for instant loading.
   - Add a `Prototype` tab (or `"Load Interactive Prototype"` button) that **lazy-loads** the official Figma embed `<iframe>` only when clicked, keeping initial page performance fast.

*Scaffold clean data entries in the projects data file with clear placeholders (`[MAGAZINE_TITLE]`, `[SPREAD_IMAGES]`, `[FIGMA_PROJECT_TITLE]`, `[FIGMA_EMBED_URL]`) so I can drop my assets and links right in.*

---

## 6. Bio, Stack & GitHub Fixes
- **Fix clipped sticky portrait:** In the 2-column Bio section, the sticky left column currently overflows the viewport height and clips the top of my portrait when scrolling to `03 Build Philosophy`. Fix this by:
  - Changing the portrait container to a tighter `1:1` or `4:3` aspect ratio with `object-cover object-top`.
  - Reducing vertical padding/gaps in the `Reading Index` below the photo so the entire sticky column fits comfortably within `calc(100vh - 6rem)`.
- **Tone down AI-style subheadings:** Rewrite stiff headings into grounded, natural language:
  - `"Schema-First UI/UX & Deterministic Engineering"` → `"How I Build"`
  - `"Monochrome telemetry"` → `"Monochrome commit log"`
  - Keep the authentic opening bio (*"21-year-old BSIT student at CBSUA–Sipocot and hobbyist developer..."*) intact.
- **GitHub Contribution Card:** Change the default selected range from `6M` to `12M` so the 52-week contribution matrix fills the card width cleanly and matches the `"52-week monochrome matrix"` header copy.

---

## 7. Compact `06. E-Certificates` Index Table
Replace the oversized 3-column certificate card grid with a compact, single-column editorial index table separated by `1px` hairlines so bright certificate colors do not overpower the page:
- **Row columns:** `Index (01)` · `Date` · `Certificate Title` · `Issuer & Hours` · `Inspect ↗` (and optional `PDF ↗` link).
- Clicking any row or `Inspect ↗` opens the existing modal/lightbox displaying the full-color certificate scan and verification details.

---

## Acceptance Criteria
- All sections remain responsive across desktop, tablet, and mobile.
- Dark/light theme toggle continues to work seamlessly across the new **Design & Editorial** section and compacted **E-Certificates** table.
- Zero layout shift or performance regression from Figma embeds (strictly lazy-loaded on user click).