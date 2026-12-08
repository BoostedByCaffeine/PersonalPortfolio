# Autonomous Implementation Plan: GPU/TDR Stability Hardening + Editorial Christmas Upgrade

**Target Repository:** `boostedbycaffeine/personalportfolio` (Next.js 15 / React 19 / Tailwind CSS v4 / Three.js r187)  
**Execution Mode:** Autonomous end-to-end engineering — stay on WebGL2 (do **not** migrate to WebGPU), eliminate Windows GPU TDR freezes/black screens, fix the 2D backdrop smearing artifact, and ship a monochrome editorial Christmas mode with a Bio avatar Santa hat, a header toggle, and automatic end-of-season removal (including hiding the toggle).

---

## 0. Codebase Audit & Root Causes (Do Not Re-Implement Already-Built Guards)

Before editing, note what is **already implemented** in the repository:
* `HeroWorkbench.tsx` already suspends `DeskScene` via `IntersectionObserver`, `document.visibilitychange`, and open Case Study drawers.
* `DeskScene.ts` already uses `renderer.shadowMap.autoUpdate = false`, and `ScreenBridge.ts` already skips unchanged CRT frames via `getRenderSignature()`.
* `GeometricParticlesBackdrop.tsx` already caps at 30 FPS and pauses when modals open or the hero covers the viewport.

The **actual root causes** behind the Windows TDR freeze/black screen and smeared backdrop artifacts are:
1. **Single-Frame Synchronous GPU Init Spike (`src/components/hero-workbench/scene/DeskScene.ts`):** On mount, `DeskScene` synchronously runs `PMREMGenerator` + `RoomEnvironment` (HDR cubemap bake), constructs **236+ individual `THREE.Mesh` objects**, **108+ `MeshStandardMaterial` instances**, and **25+ `CanvasTexture` uploads**, then calls `this.renderer.compile(this.scene, this.camera)` AND `this.renderer.render(this.scene, this.camera)` (baking the SpotLight shadow map across 200+ meshes) inside one synchronous constructor block. On integrated laptop GPUs, this exceeds the ~2-second Windows TDR timeout and resets the display driver.
2. **Continuous Ambient Idle Loop (`DeskScene.ts` + `webglContext.ts`):** `computeWorkbenchFrameDecision()` keeps `idle-ambient` rendering at 10–12 FPS continuously whenever the hero is visible, submitting 250+ PBR+IBL draw calls per frame even when idle.
3. **Oversized Procedural Textures & Unbounded Anisotropy (`McDonaldsUsagiReplica.ts`, `DeskGeometry.ts`):** `McDonaldsUsagiReplica.ts` allocates 7 procedural canvases (including `1024×512` and four `512×512`) for a small desk figurine; `createFloppyLabelTexture()` hardcodes `texture.anisotropy = 4` instead of using `qualityProfile.maxAnisotropy`.
4. **2D Backdrop Compositor Smearing (`GeometricParticlesBackdrop.tsx`):** Updating `layerEl.style.clipPath = inset(...)` on a fixed full-viewport hardware-accelerated 2D `<canvas>` without handling `contextlost` or clipping inside the canvas draw pass produces smeared white wireframe remnants along the bottom/right edges under GPU pressure.

---

## 1. Non-Negotiable Architectural & Design Constraints

* **Stay on WebGL2/WebGL1 fallback** via `acquireResilientWebGLContext()` — do **not** introduce WebGPU.
* **Swap, never stack backdrops:** When Christmas Mode is active, unmount `GeometricParticlesBackdrop` completely and mount `SnowParticlesBackdrop`. Never run two full-viewport `<canvas>` loops simultaneously.
* **Strict Seasonal Auto-Removal:** Outside the Christmas season window (Dec 1 – Jan 6), the theme must **automatically disable itself** (ignoring any old `localStorage` state) and **hide the header toggle completely** (`return null`) so zero seasonal UI or assets render once the season is over.
* **Editorial visual language:** Keep snow particles and card snow piles strictly monochrome (`#FAFAFA` / `#E4E4E7` / `#D4D4D8` / `#94A3B8` / `#CBD5E1`). For the Bio avatar Santa hat, use a refined, subtly muted editorial crimson (`#B91C1C` / `#991B1B`) with crisp `#FAFAFA` trim so it feels tasteful and cohesive with the 3D portrait without clashing with the monochrome site.
* **Zero physics loops for card snow piles:** All card snow caps must be pure inline SVG + CSS transitions (`transform: scaleY(...)`) with `pointer-events: none`.
* **Preserve all existing unit tests** (`src/lib/*.test.ts`) and ensure `next build` and `export:gh-pages` succeed cleanly.

---

## 2. Phased Implementation Plan

### Phase 1: Eliminate GPU/TDR Freezes & Memory Pressure in Hero Workbench

**Files to modify:**
* `src/components/hero-workbench/scene/webglContext.ts`
* `src/components/hero-workbench/scene/DeskScene.ts`
* `src/components/hero-workbench/scene/DeskGeometry.ts`
* `src/components/hero-workbench/scene/McDonaldsUsagiReplica.ts`

**Tasks:**
1. **Stagger heavy WebGL init out of the synchronous constructor (`DeskScene.ts`):**
   * Remove the synchronous `this.renderer.compile(this.scene, this.camera)` call from the constructor so Three.js compiles shaders lazily on the first scheduled `requestAnimationFrame` instead of stacking PMREM + shader compile + shadow bake + initial render in one frame.
   * Defer `RoomEnvironment` + `PMREMGenerator` generation to a post-first-frame `requestAnimationFrame` / `setTimeout(..., 120)` task, and gate it behind non-constrained hardware (`cores >= 6 && !mobileMode && !isSoftwareGl`) so the first paint completes in `<100ms` with Hemisphere + Spot + Rim lighting, then attaches `scene.environment` on an idle frame.
   * Split shadow map baking to the second rendered frame (`shadowNeedsUpdate` enabled after frame 1) so initial upload and shadow pass never share a single GPU command flush.
2. **Shift default idle pacing to `'on-demand'` (`webglContext.ts` & `DeskScene.ts`):**
   * Update `computeWorkbenchFrameDecision()` so that when `mode === 'IDLE'`, `!hasActiveTransition`, and `!interactionAwake`, it returns `'on-demand'` by default (zero continuous GPU draws while reading/scrolling; wakes instantly for 350–600ms on pointer hover, orbit drag, lamp toggle, disk click, or 2 FPS BIOS tick).
   * In `computeWorkbenchQualityProfile()`, cap `dprCap` to `1` on constrained hardware (`<= 4` cores or mobile) and `Math.min(safeDpr, 1.25)` on desktop.
   * On `webglcontextlost`, persist a session flag (`sessionStorage.setItem('av-workbench-safe-tier', '1')`) so a reload or recovery immediately boots in low-VRAM mode (no MSAA, no PMREM, no real-time shadows).
3. **Shrink procedural texture & VRAM footprint:**
   * In `McDonaldsUsagiReplica.ts`, halve procedural canvas sizes (`1024×512 → 512×256`, `512×512 → 256×256`, `512×128 → 256×64`) — cutting its VRAM usage by 75%.
   * In `DeskGeometry.ts`, pass `maxAnisotropy` from `qualityProfile` into `buildDeskRig()` and replace hardcoded `texture.anisotropy = 4` with `maxAnisotropy`. Set `texture.generateMipmaps = false` + `THREE.LinearFilter` on flat UI/label `CanvasTexture`s.
   * In `DeskScene.ts`, explicitly dispose all `CanvasTexture` and `WebGLRenderTarget` instances in `dispose()`.
4. **Update `src/lib/workbench.test.ts`:**
   * Align unit tests for `computeWorkbenchFrameDecision` / `computeWorkbenchQualityProfile` with the new `'on-demand'` default idle behavior and safe-tier fallback.

---

### Phase 2: Fix `GeometricParticlesBackdrop.tsx` Compositor Smearing

**Files to modify:**
* `src/components/GeometricParticlesBackdrop.tsx`

**Tasks:**
1. Remove the dynamic `layerEl.style.clipPath = inset(...)` CSS mutation on scroll. Instead, clip directly inside the 2D canvas draw call using `ctx.save(); ctx.beginPath(); ctx.rect(0, clipTop, width, height - clipTop); ctx.clip(); ... ctx.restore();` right after `ctx.clearRect(0, 0, width, height)`.
2. Add `canvas.addEventListener('contextlost', ...)` and `contextrestored` handlers so a GPU reset triggers a full `syncCanvasSize()` + `drawFrame(0, false)` repaint instead of leaving corrupted buffers.
3. Ensure `ctx.clearRect(0, 0, width, height)` always runs *before* early-returning when `isHeroCoveringViewport` is true, and reuse a pre-allocated `projected` buffer per frame instead of allocating new arrays.

---

### Phase 3: Seasonal State Engine, Auto-Removal & Header Toggle

**Files to create:**
* `src/lib/seasonal.ts`
* `src/lib/seasonal.test.ts`
* `src/components/WinterToggle.tsx`

**Files to modify:**
* `src/components/SiteHeader.tsx`

**Specifications:**
1. **`src/lib/seasonal.ts`:**
   * Export `CHRISTMAS_STORAGE_KEY = 'av-portfolio-xmas-mode'`, `CHRISTMAS_CHANGE_EVENT = 'av-portfolio-xmas-change'`, `type ChristmasPreference = 'on' | 'off'`.
   * Export pure, testable helpers:
     * `isChristmasSeason(date: Date = new Date()): boolean` — returns `true` **only** from **December 1 through January 6** (`date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6)`).
     * `parseStoredChristmasPreference(raw: string | null | undefined): ChristmasPreference | null`.
     * `resolveChristmasState(stored: string | null | undefined, date?: Date): { isSeasonActive: boolean; isChristmasEnabled: boolean }`:
       * **When `isChristmasSeason(date)` is `false`:** ALWAYS return `{ isSeasonActive: false, isChristmasEnabled: false }` (auto-removes the theme completely and hides the toggle regardless of `localStorage`).
       * **When `isChristmasSeason(date)` is `true`:** return `{ isSeasonActive: true, isChristmasEnabled: stored !== 'off' }` (defaults to ON, allows user to toggle OFF).
   * Export `useChristmasTheme(): { isSeasonActive: boolean; isChristmasEnabled: boolean; toggleChristmas: () => void }` built on `useSyncExternalStore` (listening to `CHRISTMAS_CHANGE_EVENT` and `storage` events).
     * Sync `document.documentElement.dataset.christmas = isChristmasEnabled ? 'on' : 'off'`.
     * If `!isSeasonActive`, clean up stale `localStorage.removeItem(CHRISTMAS_STORAGE_KEY)` so old preferences don't linger into next year.
2. **`src/components/WinterToggle.tsx`:**
   * Reads `useChristmasTheme()`.
   * **Auto-hide outside season:** If `!isSeasonActive`, immediately `return null` (completely hidden from the header once Christmas season ends).
   * When `isSeasonActive` is `true`, render a button matching `ThemeToggle.tsx` sizing, border, focus ring, and dark/light tokens identically (`h-9 w-9 rounded-sm border border-[#E4E4E7] bg-white ... dark:border-[#27272A] dark:bg-[#111113]`).
   * Render `Snowflake` from `lucide-react` (`size={16}`). Show a subtle active state when `isChristmasEnabled` is `true` and a muted/slashed-opacity state when turned off. Include `aria-pressed={isChristmasEnabled}`, `aria-label={isChristmasEnabled ? 'Disable Christmas theme' : 'Enable Christmas theme'}`, `title`, and `data-testid="christmas-toggle"`.
3. **`src/components/SiteHeader.tsx`:**
   * Mount `<WinterToggle />` directly beside `<ThemeToggle />` in the top-right utility cluster.

---

### Phase 4: Zero-Bloat 2D Snow Backdrop & Unified Backdrop Switcher

**Files to create:**
* `src/components/SnowParticlesBackdrop.tsx`
* `src/components/SiteBackdrop.tsx`

**Files to modify:**
* `app/page.tsx`

**Specifications:**
1. **`src/components/SnowParticlesBackdrop.tsx`:**
   * **Pre-rendered sprite cache:** On mount (and theme switch), bake 3 tiny offscreen circular sprites (`8×8`, `12×12`, `18×18` soft radial gradients) once — **never** use `ctx.shadowBlur` inside the draw loop.
   * **Palette:**
     * Dark Mode (and over dark `#09090B` footer): `#FAFAFA` / `#E4E4E7` sprites at opacities `0.18` (far), `0.42` (mid), `0.72` (near).
     * Light Mode: `#94A3B8` / `#CBD5E1` soft cool slate sprites at opacities `0.28`–`0.65` for crisp legibility on `#FAFAFA`.
   * **Particle budget & motion:**
     * Desktop: `58` flakes (`28` far, `20` mid, `10` near). Compact/mobile (`< 768px`): `28` flakes.
     * Gentle gravity (`18–54 px/s` scaled by depth), soft sine-wave horizontal drift, subtle scroll parallax, and light pointer breeze deflection.
     * Capped at **30 FPS**, `MAX_DPR = 1.25`.
     * Uses canvas `ctx.clip()` below `#top` (hero section) instead of CSS `clipPath`, and pauses completely when `document.hidden`, `[role="dialog"]` is open, `isHeroCoveringViewport`, or `prefersReducedMotion` is true (renders one crisp static winter frame under reduced motion).
     * Handles `contextlost` / `contextrestored` cleanly.
2. **`src/components/SiteBackdrop.tsx`:**
   * Reads `useChristmasTheme()`. Returns `<SnowParticlesBackdrop />` when `isChristmasEnabled` is `true`, else `<GeometricParticlesBackdrop />`.
3. **`app/page.tsx`:**
   * Replace `<GeometricParticlesBackdrop />` with `<SiteBackdrop />`.

---

### Phase 5: Sculpted SVG Snow Piles on Selected Cards + Scroll Button

**Files to create:**
* `src/components/CardSnowCap.tsx`

**Files to modify:**
* `app/globals.css`
* `src/components/FeaturedProjectCard.tsx`
* `src/components/LabProjectCard.tsx`
* `src/components/PortfolioShowcase.tsx`
* `src/components/GitHubActivitySection.tsx`
* `src/components/ScrollToTopButton.tsx`

**Specifications:**
1. **`src/components/CardSnowCap.tsx`:**
   * Reads `useChristmasTheme()`. Returns `null` immediately when `!isChristmasEnabled` (zero DOM nodes added when disabled or off-season).
   * Props: `variant: 'wide' | 'card-0' | 'card-1' | 'card-2' | 'ledger' | 'button-cap'`, `className?: string`.
   * Renders a `pointer-events-none select-none` absolute-positioned inline `<svg preserveAspectRatio="none">` sitting cleanly along the top edge (`-top-[7px]` to `-top-[9px]` for cards, `-top-[4px]` for `button-cap`):
     * **5 distinct asymmetrical organic drift paths** (`wide` for BloomHub, `card-0`/`card-1`/`card-2` so the 3 Hobbyist Project cards never look copy-pasted, `ledger` for the GitHub card, and `button-cap` curved arc for the circular Scroll-to-Top button).
     * **Monochrome two-tone shading:** SVG `<linearGradient>` from `#FAFAFA` (top) to `#D4D4D8` (bottom overhang) in dark mode, and `#FFFFFF` to `#E4E4E7` with a crisp `1px` `rgba(161, 161, 170, 0.45)` underside lip stroke in light mode so snow separates cleanly from white cards.
     * **Hover micro-interaction:** Include 3 tiny CSS-animated snow dust circles (`r="1.2"`) tucked along one drift edge that gently detach and fade on parent `.group:hover` (gated to `@media (hover: hover) and (pointer: fine)` and disabled under `prefers-reduced-motion: reduce`).
2. **Gradual CSS accumulation (`app/globals.css`):**
   * Add `.snow-cap-drift` utility: animates `transform: scaleY(0.18)` → `scaleY(1)` (`transform-origin: bottom center`) over `18s cubic-bezier(0.22, 1, 0.36, 1)` once on mount so snow feels like it settles naturally over time with zero JS loops.
   * Under `@media (prefers-reduced-motion: reduce)`, lock `transform: scaleY(1); animation: none;` immediately.
3. **Surgical placement (avoid `overflow-hidden` clipping):**
   * **`FeaturedProjectCard.tsx`:** Add `relative group/snow` to outer `<article className="relative w-full">` and mount `<CardSnowCap variant="wide" />` as a sibling *outside* the inner `<button className="... overflow-hidden">`.
   * **`LabProjectCard.tsx` + `PortfolioShowcase.tsx`:** Add optional `snowVariant?: 0 | 1 | 2` prop to `LabProjectCard`, pass `snowVariant={(index % 3) as 0 | 1 | 2}` from `PortfolioShowcase.tsx`, add `relative` to `<article>`, and mount `<CardSnowCap variant={`card-${snowVariant}`} />` outside the inner button.
   * **`GitHubActivitySection.tsx`:** Add `relative` to the primary GitHub card container and mount `<CardSnowCap variant="ledger" />` at the top edge.
   * **`ScrollToTopButton.tsx`:** Mount `<CardSnowCap variant="button-cap" />` inside the button wrapper (ensuring no `overflow-hidden` clips the tiny top cap).
   * **Intentionally omit** snow caps from E-Certificates table rows, Core Skills chips, and Design & Editorial filter bars to keep the editorial rhythm uncluttered.

---

### Phase 6: Bio Avatar Santa Hat (`InteractiveAvatarPortrait.tsx`)

**Files to create:**
* `src/components/AvatarSantaHat.tsx`

**Files to modify:**
* `src/components/InteractiveAvatarPortrait.tsx`

**Specifications:**
1. **`src/components/AvatarSantaHat.tsx`:**
   * Reads `useChristmasTheme()`. Returns `null` immediately when `!isChristmasEnabled` (auto-removes when toggled off or when Christmas season ends).
   * Renders a crisp, high-craft inline SVG Santa hat (`pointer-events-none select-none`) styled to fit the 3D avatar's head silhouette:
     * **Palette:** Muted editorial crimson crown (`#B91C1C` → `#991B1B` linear gradient with a subtle `#7F1D1D` fold shadow), plush off-white fur brim (`#FAFAFA` → `#E4E4E7`), and a soft drooping pom-pom on the right side.
     * **Positioning:** Anchored inside the avatar's head/transform wrapper (`position: absolute; top: 2%; left: 50%; transform: translateX(-50%) rotate(-5deg); width: 64%; z-index: 20;`) so it sits naturally across the top of the avatar's hair without covering the eyebrows or eye-tracking rig.
     * **Interactive sync:** Because it lives inside the same transform container as the portrait (or receives the portrait's subtle tilt/wacky-flip state), clicking the portrait for the face-flip gives the hat a subtle playful bob/tilt (`transition-transform duration-300`), disabled under `prefers-reduced-motion: reduce`.
2. **`src/components/InteractiveAvatarPortrait.tsx`:**
   * Mount `<AvatarSantaHat />` inside the portrait's relative image container above the avatar layers, ensuring the container allows the hat's pom-pom/brim to sit cleanly without awkward clipping.

---

### Phase 7: Zero-Cost Winter Touch in Hero Workbench CRT BIOS

**Files to modify:**
* `src/components/hero-workbench/engine/disks/IdleBiosApp.ts`

**Specifications:**
1. Inside `IdleBiosApp.ts`, read `typeof document !== 'undefined' && document.documentElement.dataset.christmas === 'on'` (also allow an optional override flag for deterministic unit tests).
2. When Christmas mode is ON:
   * Render a subtle monochrome header badge (`DEC // WINTER`) next to `AV // BIOS v2.6` and include a winter step token in `getRenderSignature()`.
   * Draw `10` deterministic monochrome ASCII snow specks (`·` and `*` in `rgba(228, 228, 231, 0.28)`) drifting downward inside the calibration perimeter frame at the existing `targetFps = 2` cadence — zero extra WebGL meshes, shaders, or GPU memory.

---

## 3. Automated & Manual Verification Gate

Run all checks sequentially and fix any failures before marking complete:

### A. Automated Checks
1. **Unit tests:**
   ```bash
   node --experimental-strip-types --test src/lib/*.test.ts
   ```
   * `src/lib/seasonal.test.ts` must verify:
     * December date (`2026-12-08`) → `isSeasonActive: true`, `isChristmasEnabled: true` by default.
     * Early January date (`2027-01-05`) → `isSeasonActive: true`, `isChristmasEnabled: true`.
     * Post-season date (`2027-01-07` and `2026-07-15`) → `isSeasonActive: false`, `isChristmasEnabled: false` **even if** `stored === 'on'` (proving auto-removal and toggle hiding).
     * Explicit `'off'` preference during December → `isSeasonActive: true`, `isChristmasEnabled: false`.
2. **Typecheck & Lint:**
   ```bash
   npx tsc --noEmit
   npm run lint
   ```
3. **Production & Static Export Builds:**
   ```bash
   npm run build
   npm run export:gh-pages
   ```

### B. Manual Performance & Visual Acceptance Checklist
* **Cold Load (TDR Check):** Open on laptop in Chrome with DevTools Performance recording; initial hero render completes without UI freeze, black screen, or `webglcontextlost`.
* **Idle GPU Usage:** Leave hero visible and untouched for 15 seconds → Chrome Task Manager (`Shift+Esc`) shows GPU process dropping to near-idle.
* **Scroll Off-Screen:** Scroll to Bio / GitHub / Certificates → Hero WebGL loop stops completely; only the single 30 FPS 2D snow canvas runs; zero smeared wireframe remnants appear at viewport edges.
* **Bio Avatar Santa Hat:** Verify the hat sits naturally on the avatar's head across desktop and mobile viewports, does not obstruct the eye-tracking rig, and disappears cleanly when toggled off.
* **Toggle & Auto-Removal Check:**
  * During Dec 1 – Jan 6: Snowflake toggle is visible in `SiteHeader`, toggles snow canvas + card snow caps + avatar Santa hat + CRT winter BIOS on/off cleanly, and persists preference across reloads.
  * Simulated post-season date (e.g., Jan 7): Theme auto-disables (`GeometricParticlesBackdrop` renders, no snow caps, no Santa hat) and the Snowflake toggle is completely hidden from `SiteHeader`.
* **Theme Toggle Parity:** Flip Dark ↔ Light mode → Snow flakes switch to soft slate, card snow caps keep crisp top highlights + subtle underside lip, and hero desk lighting transitions smoothly without context loss.
* **Reduced Motion (`prefers-reduced-motion: reduce`):** Snow renders as a calm static winter frame, snow caps render immediately at full height (`scaleY(1)`), and hover/hat animations stay disabled.