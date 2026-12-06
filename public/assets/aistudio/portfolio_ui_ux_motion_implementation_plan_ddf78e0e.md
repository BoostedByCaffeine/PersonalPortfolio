# Portfolio UI/UX, Motion & Performance Implementation Plan

> **Context:** Next.js (App Router) static-exported monochrome architectural portfolio (`boostedbycaffeine/personalportfolio`) using Tailwind CSS, `motion/react`, `lucide-react`, and `three`.
> **Goal:** Elevate perceived craft, tactile responsiveness, scroll choreography, and reading UX while strictly preserving the monochrome editorial aesthetic (`#FAFAFA` / `#09090B` / `#E4E4E7` / `#27272A`) and 60fps performance.

---

## Global Constraints for the Coding Agent

1. **Aesthetic Restraint:** Strict monochrome palette only. No neon glows, colored gradients, drop-shadow bounce lifts, or SaaS clichés.
2. **Motion Discipline:** Use `motion/react` (already installed) and GPU-composited properties (`transform`, `opacity`, `clip-path`). Default easing curve: `[0.22, 1, 0.36, 1]`.
3. **Accessibility First:** Every new animation or scroll effect **must** respect `prefers-reduced-motion: reduce`. Maintain keyboard navigation, ARIA attributes, and focus management.
4. **No Scroll-Jacking:** Keep native browser scrolling intact. All scroll effects must be passive observers or `useScroll` transforms.
5. **Preserve Existing Tests:** Do not break existing unit tests in `src/lib/*.test.ts`. Run typecheck, lint, and tests after each phase.

---

## Phase 1: Asset Optimization & Performance Foundation

**Objective:** Eliminate main-thread image decode jank before layering in scroll choreography.

### Target Files
- `public/assets/aistudio/*`
- `src/data/projects.ts`
- `src/components/HeroCanvasSlot.tsx`

### Tasks
1. **Batch-Convert Heavy PNGs to WebP:**
   - Convert all uncompressed `.png` assets in `public/assets/aistudio/` (currently 500 KB–1.54 MB each) to `.webp` (quality ~82–85, max width 1920px for landscape screenshots, 1000px for portraits).
   - Target `< 120 KB` per UI screenshot and `< 80 KB` for `formal_pic_*`.
   - Update all image references in `src/data/projects.ts` to point to the new `.webp` paths and verify `width`/`height` metadata matches.
2. **Verify Dynamic Loading:**
   - Ensure `HeroThreeScene` is dynamically imported (`next/dynamic` with `ssr: false`) inside `HeroCanvasSlot.tsx` so Three.js does not block initial HTML/CSS paint.

### Acceptance Criteria
- Total image payload in `public/assets/aistudio/` reduced by >70%.
- Zero broken image links in Light or Dark mode.

---

## Phase 2: `HeroThreeScene.tsx` — Mechanical Scroll Deconstruction & Velocity Torque

**Objective:** Upgrade the 3D hero sculpture from a passive floating object into an architectural centerpiece that responds to scroll depth and momentum.

### Target File
- `src/components/HeroThreeScene.tsx`

### Tasks
1. **Smooth Canvas Fade-In:**
   - Set `domElement.style.opacity = '0'` and `domElement.style.transition = 'opacity 550ms cubic-bezier(0.22, 1, 0.36, 1)'` on mount.
   - After the initial `renderFrame(0.6, 0.016)` call, trigger `requestAnimationFrame(() => { if (!disposed) domElement.style.opacity = '1'; })` so shader/PMREM compilation never flashes.
2. **Reliable Pointer Reset:**
   - Replace `window.addEventListener('pointerleave', ...)` with `document.documentElement.addEventListener('mouseleave', handlePointerReset, { passive: true })` and `window.addEventListener('blur', handlePointerReset, { passive: true })`. Clean up both listeners on unmount.
3. **Scroll-Velocity Gimbal Torque:**
   - Track `lastScrollY`, `scrollVelocity`, and `gimbalImpulseOffset`.
   - On scroll, accumulate clamped scroll delta (`[-2.2, 2.2]`) into `scrollVelocity`.
   - Inside `renderFrame`, exponentially decay `scrollVelocity` (`Math.exp(-5.0 * safeDt)`) and feed it into `gimbalImpulseOffset`, applying it to `gimbalGroup.rotation.y`, `gimbalGroup.rotation.z`, and counter-rotating `haloGroup.rotation.z`.
4. **Exploded Blueprint Scroll Mechanics:**
   - Using `scrollClamped = Math.min(scrollCurrent, 1)`:
     - Dolly camera in subtly: `camera.position.z = 7.6 - scrollClamped * 0.65`, `camera.position.y = 0.08 - scrollClamped * 0.24`, `camera.lookAt(0, 0, 0)`.
     - Expand outer geometry subtly: `cageLines.scale.setScalar(1 + scrollClamped * 0.14)`, `haloGroup.scale.setScalar(1 + scrollClamped * 0.1)`.
     - Separate polar finials along the spindle: `topCap.position.y = 1.04 + scrollClamped * 0.18`, `bottomCap.position.y = -1.04 - scrollClamped * 0.18`.
5. **Bottom Edge Dissolution:**
   - Add a `pointer-events-none` bottom gradient veil (`h-28 bg-gradient-to-t from-[#FAFAFA] via-[#FAFAFA]/60 to-transparent dark:from-[#09090B] dark:via-[#09090B]/60`) inside the hero container so the dot grid and particles dissolve cleanly into the next section.

### Acceptance Criteria
- Canvas fades in smoothly on load with zero flash.
- Scrolling down gently dollies the camera, expands the outer cage/finials, and imparts damped spin to the gimbal rings.
- `IntersectionObserver` still pauses the RAF loop completely when scrolled off-screen.
- `prefers-reduced-motion: reduce` still renders a single crisp static frame.

---

## Phase 3: `CaseStudyDrawer.tsx` — Choreography, Jump-Nav, Scroll Lock & Lightbox Cycling

**Objective:** Fix exit-animation and scrollbar-jump bugs while turning the drawer into a high-conversion case study reader.

### Target Files
- `src/components/CaseStudyDrawer.tsx`
- `src/components/PortfolioShowcase.tsx` (for URL state sync)

### Tasks
1. **Smooth Exit & Project Crossfade (`AnimatePresence`):**
   - Wrap the drawer overlay and panel in `AnimatePresence` + `motion.div` from `motion/react` so the drawer content remains mounted while sliding out (`x: '100%'` → `0` → `'100%'`, `duration: 0.34`, `ease: [0.22, 1, 0.36, 1]`).
   - Wrap `<CaseStudyBody />` in `<motion.div key={project.slug}>` with a subtle `opacity: 0, y: 8` → `opacity: 1, y: 0` transition when cycling via Previous/Next buttons.
2. **Scrollbar-Compensated Body Lock & Focus Restoration:**
   - On open, capture `previousFocusRef.current = document.activeElement as HTMLElement | null`.
   - Measure `scrollbarWidth = window.innerWidth - document.documentElement.clientWidth`; apply `document.body.style.paddingRight = \`${scrollbarWidth}px\`` alongside `overflow = 'hidden'` to prevent horizontal layout shift on Windows.
   - Restore `overflow`, `paddingRight`, and call `previousFocusRef.current?.focus()` on close.
3. **Sticky Jump-Nav + 1px Reading Progress Hairline:**
   - Track `scrollProgress` (`0..1`) and `activeSection` on `scrollAreaRef`.
   - Add a compact monospace jump-nav bar inside the sticky `<header>` (`Specs`, `Problem`, `Architecture` [if present], `Screens`/`Wireframes`, `Decisions`) that smoothly scrolls to each section (`scroll-mt-6` on each `<section>`).
   - Anchor a `1px` `scaleX`-driven reading progress hairline to the bottom edge of the drawer `<header>`.
4. **Lightbox Keyboard & Button Cycling:**
   - Add `ArrowLeft` and `ArrowRight` keyboard handlers when `activeScreen` is open.
   - Add `02 / 06` monospace counter and Previous/Next icon buttons next to the Close button in the lightbox header.
5. **URL State Sync (`PortfolioShowcase.tsx`):**
   - Sync the open case study slug with `?project=<slug>` using `window.history.pushState` / `popstate` so recruiters can share direct links and the browser Back button closes the drawer instead of leaving the site.

### Acceptance Criteria
- Closing the drawer animates the full content off-screen (no blank white/dark slab).
- Opening/closing the drawer causes zero horizontal layout shift on desktop Windows.
- Keyboard users can press `ArrowLeft`/`ArrowRight` in the lightbox, `Esc` closes lightbox first then drawer, and focus returns to the triggering card.
- Direct URL `/?project=<slug>` opens the corresponding case study on load.

---

## Phase 4: `EditorialReveal.tsx` & Scroll Choreography Across Sections

**Objective:** Replace uniform `fade-up` entrances with intentional architectural variants and subtle depth hierarchy.

### Target Files
- `src/components/EditorialReveal.tsx`
- `src/components/FeaturedProjectCard.tsx`
- `src/components/LabProjectCard.tsx`
- `src/components/SiteHeader.tsx`
- `src/components/WorkflowSection.tsx`

### Tasks
1. **Upgrade `EditorialReveal.tsx` (Backwards-Compatible):**
   - Add `variant?: 'fade-up' | 'curtain' | 'line' | 'hairline'` prop (default `'fade-up'`).
     - `curtain`: Animates `clipPath: 'inset(0% 0% 100% 0%)'` → `'inset(0% 0% 0% 0%)'` with an inner `scale(1.05 → 1.0)` counter-zoom.
     - `line`: `overflow-hidden` wrapper with inner `y: '105%'` → `'0%'` masked rise.
     - `hairline`: `1px` divider animating `scaleX: 0` → `1` (`origin-left`).
   - Export `EditorialParallax` using `useScroll` + `useTransform` (`offset` default `16px`, disabled when `prefersReducedMotion` is true).
2. **Apply Variants to Portfolio Sections:**
   - `FeaturedProjectCard.tsx`: Wrap media frame in `variant="curtain"` and `<EditorialParallax offset={18}>`; wrap metadata column in `<EditorialParallax offset={-10}>` on `lg:` screens.
   - `LabProjectCard.tsx`: Wrap thumbnails in `variant="curtain"`. Add desktop-only (`@media (hover: hover) and (pointer: fine)`) sibling dimming on the parent grid (`group-hover/grid:opacity-55 hover:!opacity-100`) and subtle `translate-x-0.5 -translate-y-0.5` on the corner arrow icon.
   - Section headings & dividers: Use `variant="line"` for serif section titles and `variant="hairline"` for top section rules.
3. **Header Compression & Reading Hairline (`SiteHeader.tsx`):**
   - Morph `BrandMark` into compact `AvMonogram` once `scrollY > 120`.
   - Add a `1px` `scaleX` page-scroll progress hairline along the bottom border of `SiteHeader`.
4. **Sticky Split-Rail Workflow (`WorkflowSection.tsx`):**
   - Make the left column `lg:sticky lg:top-24 lg:self-start` with an active step indicator (`01`–`04`) updated via `IntersectionObserver` as the right-hand workflow phases scroll past.

### Acceptance Criteria
- Every existing `<EditorialReveal>` usage continues to work without breaking props.
- No layout shift (CLS = 0) during curtain or line reveals.
- All parallax and reveal animations gracefully fall back to static states under `prefers-reduced-motion: reduce`.

---

## Phase 5: Tactile Theme Transition

**Objective:** Replace abrupt light/dark snapping with a crisp radial wipe from the toggle button.

### Target Files
- `src/components/ThemeToggle.tsx`
- `app/globals.css`

### Tasks
1. **View Transitions API Radial Wipe (`ThemeToggle.tsx`):**
   - On toggle click, capture button center coordinates `(x, y)` and compute `endRadius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))`.
   - If `document.startViewTransition` is supported and `prefers-reduced-motion` is not enabled, wrap the theme class toggle in `document.startViewTransition(...)` and animate `::view-transition-new(root)` with `clipPath: ['circle(0px at x y)', 'circle(endRadius at x y)']` (`duration: 450`, `easing: 'cubic-bezier(0.22, 1, 0.36, 1)'`).
   - Fall back to an instant swap in unsupported browsers.
2. **View Transition CSS (`app/globals.css`):**
   - Add `::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }` so the custom clip-path animation runs cleanly without default crossfade interference.

### Acceptance Criteria
- Clicking `ThemeToggle` expands the new theme radially from the button in Chromium/Safari; swaps cleanly without errors in Firefox.
- `HeroThreeScene` `MutationObserver` and `ThemeAwareImage` update in sync with the transition.

---

## Verification Checklist (Run After Implementation)

- [ ] `bun run lint` / `npm run lint` passes with zero errors.
- [ ] `npx tsc --noEmit` passes with zero TypeScript errors.
- [ ] Existing unit tests (`src/lib/*.test.ts`) pass.
- [ ] Manual check in Light & Dark modes at `375px`, `768px`, and `1440px` viewports.
- [ ] Manual check with `prefers-reduced-motion: reduce` enabled in DevTools.
- [ ] Confirm `HeroThreeScene` pauses RAF when scrolled past the fold (check DevTools Performance/FPS meter).