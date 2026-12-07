# AV-WORKBENCH: Interactive 3D Desk & Playable CRT Hero Specification

**Purpose:** This document is a complete engineering and design specification for replacing the portfolio's current wireframe orb hero with an interactive Three.js monochrome workstation (`AV-WORKBENCH`). Visitors can orbit the desk, inspect framed editorial/Figma prints, and insert playable floppy disks into a working CRT monitor—featuring **4 Portfolio Disks** and **4 Multi-Level Arcade Classics**.

**Target Stack:** Next.js (App Router, TypeScript) · Three.js / WebGL2 · Offscreen HTML5 2D Canvas · Web Audio API · Tailwind CSS  
**Aesthetic:** Monochrome Editorial Workbench — matte off-black (`#0F0F11`), warm paper/aluminum highlights, subtle phosphor screen glow, zero neon AI-slop gradients, zero marketing fluff.

---

## 1. Visual & Spatial Scene Composition

Keep the entire 3D diorama under **25,000 triangles** and **30 draw calls** using clean procedural Three.js geometry (or low-poly `.glb` props).

### Desk Layout (Work vs. Play Separation)
* **Centerpiece — CRT Monitor & Chassis:** Boxy matte dark-gray/aluminum retro-minimalist monitor with a slightly recessed glass screen plane (`4:3` aspect ratio) and subtle power LED.
* **Right of Monitor — Dual Disk Drive:** Compact stacked monochrome drive unit with a physical slot and a status LED (dim idle → pulsing amber/white when reading).
* **Right-Hand Disk Tray (Portfolio Builds):** 4 matte-black 3.5" / 5.25" disks standing upright in a neat tray with crisp white-on-black typographic labels:
  1. `BLOOMHUB_POS.DSK`
  2. `LILO_GARDEN.DSK`
  3. `KLASIK_3D.DSK`
  4. `ASEET_VIEW.DSK`
* **Left-Hand Desk Stack (Arcade Classics):** 4 loose disks fanned casually across the left side of the desk with distinct monochrome/phosphor accent sticker strips:
  1. `SNAKE.DSK` (Crisp White `#F4F4F0`)
  2. `SWARM.DSK` (Cool Cyan `#4DEEEA`)
  3. `MAZE.DSK` (Phosphor Green `#33FF66`)
  4. `TANK90.DSK` (Warm Amber `#FFB000`)
* **Back Wall — 3 Framed Editorial Prints:** Thin matte-black frames displaying static textures of:
  1. School Magazine Cover
  2. Figma UI/UX Spread 01
  3. Figma UI/UX Spread 02
  * *Interaction:* Hovering highlights the frame border; clicking opens the portfolio's existing slide-over drawer directly to that project.
* **Right Corner — Architectural Desk Lamp:** Casts a single warm spotlight cone (`1024 × 1024` shadow map) across the desk. Clicking the shade toggles lighting mood (Warm Evening Tungsten vs. Crisp Studio Daylight).
* **Quiet Easter Egg:** A miniature matte-resin figurine resting near the lamp (placeholder primitive ready to swap for the custom reclining 3D self-avatar `.glb`). Clicking it prints a quiet status line on the CRT or browser console.

---

## 2. Technical Architecture & Module Structure

```text
src/components/hero-workbench/
├── HeroWorkbench.tsx          # 'use client' wrapper, HUD overlay, mobile controls, IntersectionObserver
├── scene/
│   ├── DeskScene.ts           # WebGLRenderer, lighting, camera rig, animation loop, dispose()
│   ├── DeskGeometry.ts        # Procedural meshes (desk, CRT, drive, lamp, 8 disks, 3 wall frames)
│   ├── CrtMaterial.ts         # Custom ShaderMaterial (CanvasTexture + scanlines + vignette + glare)
│   └── RaycastController.ts   # Disk hover lift, 3D->2D HTML tooltip projection, CRT UV forwarding
├── engine/
│   ├── ScreenBridge.ts        # Offscreen 640x480 2D canvas manager, 30fps dirty-frame loop, app router
│   ├── ArcadeShell.ts         # Shared HUD (SCORE/BEST/LVL/LIVES), localStorage hi-scores, pause/game-over
│   ├── AudioSynth.ts          # Procedural Web Audio foley (disk click/whir) + 8-bit game SFX
│   └── disks/
│       ├── IdleBiosApp.ts
│       ├── portfolio/
│       │   ├── BloomHubPosMini.ts
│       │   ├── LiloGardenMini.ts
│       │   ├── KlasikMini.ts
│       │   └── AseetInspectorMini.ts
│       └── arcade/
│           ├── SnakeGame.ts
│           ├── SwarmGame.ts
│           ├── MazeGame.ts
│           └── TankGame.ts
└── data/
    └── diskManifest.ts        # Metadata, phosphor tint, resting Vector3/Euler, deep-link URLs/drawer IDs
```

---

## 3. Core Systems Specification

### 3.1. 4-State Camera & Input State Machine
All interactions must be governed by an explicit state machine (`'IDLE' | 'INSERTING' | 'PLAYING' | 'EJECTING'`) to prevent input collisions:

1. **`IDLE` (Overview):**
   * Camera rests at a slight desk overview angle with clamped `OrbitControls`: `enableZoom = false`, `enablePan = false`, `minAzimuthAngle = -0.38`, `maxAzimuthAngle = 0.38`, `minPolarAngle = 1.18`, `maxPolarAngle = 1.48`, `enableDamping = true`.
   * CRT runs `IdleBiosApp` (`AV // BIOS v2.6`, animated `</>` → `AV` mark, live clock, `"SELECT A DISK TO BOOT"`).
   * Hovering any disk smoothly lerps it upward/forward (`+0.08` units) and projects its 3D world position (`pos.project(camera)`) to a sharp HTML tooltip (`Title` + 1-line description).
2. **`INSERTING` (0.65s):**
   * Lock orbit controls and disk raycasting.
   * Tween the clicked disk along a 3-point `THREE.CubicBezierCurve3` from its resting desk transform into the drive slot.
   * Pulse the drive LED and trigger `AudioSynth.playDiskInsert()` (if unmuted).
   * Update CRT phosphor tint uniform (`uTint`) to match the inserted disk.
3. **`PLAYING` (Focused CRT):**
   * Smoothly damp `camera.position` and `controls.target` (`THREE.MathUtils.damp`) to tightly frame the CRT glass.
   * Fade in minimal top-right HUD pills: `PAUSE` (`P`) and `EJECT` (`Esc`), plus a bottom-right deep-link pill if a portfolio disk is active (e.g., `"Open Case Study ↗"`).
   * **UV Pointer Forwarding:** On `pointerdown`, `pointermove`, and `pointerup` over the CRT mesh, use `hits[0].uv` to map directly to the offscreen canvas:
     * `canvasX = hits[0].uv.x * 640`
     * `canvasY = (1 - hits[0].uv.y) * 480`
     * Dispatch to `ScreenBridge.onPointer(type, canvasX, canvasY)`.
   * **Keyboard Forwarding:** Forward `keydown`/`keyup` to `ScreenBridge.onKey()`. Call `e.preventDefault()` on `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, and `Space` so the browser page never scrolls mid-game.
4. **`EJECTING` (0.55s):**
   * Triggered by `EJECT` button or `Escape` key.
   * Reverse disk tween back to its resting desk transform, damp camera back to `IDLE`, play `AudioSynth.playDiskEject()`, and restore `IdleBiosApp`.

### 3.2. Offscreen Canvas (`ScreenBridge`) & CRT Shader (`CrtMaterial`)
* **Canvas Resolution:** Fixed `640 × 480` offscreen `<canvas>`.
* **Uniform Disk Interface (`DiskApp`):**
  ```ts
  export interface DiskApp {
    id: string;
    phosphorTint: string; // hex color for CRT glow
    init(ctx: CanvasRenderingContext2D, audio: AudioSynth): void;
    update(dt: number): void;
    render(ctx: CanvasRenderingContext2D): void;
    onPointer?(type: 'down' | 'move' | 'up', x: number, y: number): void;
    onKey?(type: 'down' | 'up', code: string): void;
    setPaused?(paused: boolean): void;
    destroy?(): void;
  }
  ```
* **CRT Fragment Shader (`CrtMaterial.ts`):**
  * Sample `THREE.CanvasTexture` with `THREE.NearestFilter` for crisp pixel art.
  * Apply subtle horizontal scanlines (`0.08`–`0.12` intensity), soft corner vignette, and a faint diagonal glass specular reflection. Do **not** overdo barrel distortion or chromatic aberration so text remains razor-sharp.

### 3.3. Shared Arcade Shell (`ArcadeShell.ts`)
Used by all 4 classic games to guarantee consistent polish:
* **Top Status Bar (`0..40px` height):** Crisp monospace pixel HUD displaying `SCORE`, `BEST` (persisted in `localStorage` under `av_hi_<gameId>`), `LVL`, and `LIVES` icons.
* **Playable Viewport:** `640 × 440` (`y: 40..480`).
* **Standard Overlays:**
  * `TITLE`: Game title, control hint, `"PRESS SPACE OR CLICK TO START"`.
  * `LEVEL_CLEAR`: 1.5-second intermission banner (`"STAGE 02 — SPEED UP"` / stage subtitle) before spawning the next level.
  * `PAUSED`: Dimmed overlay with `"PAUSED — PRESS P TO RESUME"`.
  * `GAME_OVER`: Final score, `"NEW HIGH SCORE"` badge if beaten, `"PRESS SPACE OR CLICK TO RETRY"`.

---

## 4. Portfolio Disks Specification (Right Tray)

1. **`BLOOMHUB_POS.DSK`** (Amber/White tint)
   * Interactive retro counter POS terminal. Visitors click 4–5 floral SKUs to add to cart, see FEFO batch stock deduct in real time, and click `PRINT RECEIPT` to watch an animated ESC/POS thermal ticket scroll onto the screen.
   * Deep link: Opens the **BloomHub** slide-over case study drawer.
2. **`LILO_GARDEN.DSK`** (Warm Sage/Green tint)
   * Lightweight native 2D canvas mini-sanctuary. Visitors move a pixel character with WASD/Arrows or click-to-walk, interact with Lilo (blue collar) and Cheeto (heterochromia), and toggle Sunny/Rainy weather.
   * Deep link: External link to live Lilo's Garden PWA.
3. **`KLASIK_3D.DSK`** (Warm Espresso/Amber tint)
   * 1-bit retro barista timing mini-game: hit `Space` or click in the sweet spot across 3 quick steps (`GRIND` → `TAMP` → `POUR`) to serve a cup and increment the daily cup counter.
   * Deep link: External link to live Klasik 3D build.
4. **`ASEET_VIEW.DSK`** (Crisp White/Cyan tint)
   * Lightweight software-projected 3D wireframe inspector right on the 2D canvas: drag on the CRT screen to rotate a low-poly geometric avatar/icosahedron, with clickable CRT buttons to toggle `WIREFRAME`, `VERTICES`, and `AUTO-SPIN`.
   * Deep link: External link to live aSEEt studio.

---

## 5. Multi-Level Arcade Classics Specification (Left Stack)

Every arcade game must include **at least 5 distinct handcrafted/progressive levels** (looping with increased speed after Level 5 so skilled players can chase high scores).

### 5.1. `SNAKE.DSK` — Classic Snake (`SnakeGame.ts`)
* **Grid:** `32 × 22` cells (`20px` per cell inside the `640 × 440` playfield).
* **Controls:** `Arrow Keys` / `WASD` (buffered 1-turn input queue to prevent accidental 180° self-collisions on rapid double-taps).
* **Mechanics:** Standard food (`+10 pts`), timed blinking bonus fruit every 5th food (`+50 pts`), portal wrap-around toggleable per level.
* **Level Progression (Advance every 10 apples eaten):**
  * **Level 1 (`OPEN FIELD`):** No interior walls, base tick `135ms`.
  * **Level 2 (`CORNER PILLARS`):** 4 symmetrical corner L-blocks, tick `120ms`.
  * **Level 3 (`CENTER CROSS`):** Solid `+` barrier in the center of the arena, tick `108ms`.
  * **Level 4 (`TWIN CORRIDORS`):** Horizontal staggered wall lanes requiring clean U-turns, tick `96ms`.
  * **Level 5 (`THE VAULT`):** Boxed central chamber with 4 narrow entryways, tick `85ms`.
  * **Level 6+:** Cycles layouts 1–5 with `-6ms` tick speed per loop (floor `60ms`).

### 5.2. `SWARM.DSK` — Galaga-Inspired Shooter (`SwarmGame.ts`)
* **Controls:** `A/D` or `←/→` to move ship, `Space` (or click CRT) to fire (max 2 active player bolts on screen).
* **Mechanics:** 3 lives, crisp pixel-art enemy rows (Drones, Escorts, Commanders), enemies sway in formation and periodically peel off along smooth quadratic Bezier dive paths while firing aimed shots.
* **Level Progression (Advance when all wave enemies are cleared):**
  * **Level 1 (`SCOUT WAVE`):** 3 rows of 6 Drones; 1 diver at a time; slow enemy bolts.
  * **Level 2 (`PINCER FLIGHT`):** 3 rows of 7 (Drones + Escorts); up to 2 simultaneous divers on curved swoops.
  * **Level 3 (`COMMANDER SQUAD`):** Adds 2-HP Commanders at the top row that flash white on first hit; faster dive cadence.
  * **Level 4 (`CHALLENGING STAGE`):** Bonus wave—enemies fly in choreographed figure-8 arcs without firing; clearing all grants `+500` bonus.
  * **Level 5 (`SWARM ASSAULT`):** Full 4-row formation with 3 simultaneous divers and twin-shot Commanders.
  * **Level 6+:** Loops waves with `+12%` dive speed and tighter fire intervals.

### 5.3. `MAZE.DSK` — Pac-Man-Inspired Maze (`MazeGame.ts`)
* **Grid:** `19 × 15` symmetrical tile map (`28px` tiles, centered in the `640 × 440` playfield).
* **Controls:** `Arrow Keys` / `WASD` with corner-turning input buffering (smoothly turns as soon as the next intersection opens).
* **Mechanics:** Collect all pellets to clear the level. 4 corner Power Pellets turn all 4 ghosts vulnerable (blinking wireframe state) for `6s`, allowing chained eats (`+200`, `+400`, `+800`, `+1600`).
* **Ghost AI (4 distinct simple behaviors):**
  * *Chaser:* Targets player's current tile.
  * *Ambusher:* Targets 4 tiles ahead of player's facing direction.
  * *Flanker:* Alternates between chasing and scattering to its home corner.
  * *Wanderer:* Picks random valid turns at intersections.
* **Level Progression (3 distinct symmetrical maze layouts + scaling speed):**
  * **Level 1 (`SECTOR 01`):** Classic open loop maze, 3 active ghosts, `6.5s` power pellet duration.
  * **Level 2 (`SECTOR 02`):** Tighter central corridors + side wrap-around tunnel, all 4 ghosts active, `5.5s` power duration.
  * **Level 3 (`SECTOR 03`):** Multi-chamber grid with 2 side tunnels, faster ghost speed, `4.5s` power duration.
  * **Level 4 (`SECTOR 01 — TURBO`):** Layout 1 with higher ghost chase ratio and `3.5s` power duration.
  * **Level 5 (`SECTOR 03 — OVERDRIVE`):** Layout 3 with maximum chase speed and `2.5s` power duration.

### 5.4. `TANK90.DSK` — Battle City-Inspired Arena (`TankGame.ts`)
* **Grid:** `16 × 11` tile arena (`40px` tiles = `640 × 440`).
* **Tile Types:** `0 = Empty`, `1 = Destructible Brick` (takes 1–2 hits), `2 = Indestructible Steel`, `3 = Home Base` (bottom-center icon; game over immediately if destroyed).
* **Controls:** `Arrow Keys` / `WASD` to drive in 4 directions, `Space` to fire shells.
* **Mechanics:** Defend the Home Base while destroying a fixed quota of enemy tanks per stage (spawning from top-left, top-center, and top-right). Shells cancel each other out on collision.
* **Level Progression (5 handcrafted tile maps):**
  * **Level 1 (`OUTPOST`):** Light brick cover around Home Base, 6 Basic Enemy Tanks (1 HP, slow).
  * **Level 2 (`FORTRESS`):** Brick fortress + 2 steel flank pillars, 8 enemies (Basic + Fast Scout Tanks).
  * **Level 3 (`CROSSFIRE`):** Central steel cross dividing the map into 4 quadrants, 10 enemies (adds 2-HP Armored Tanks that flash on hit).
  * **Level 4 (`SIEGE`):** Narrow brick choke points leading toward the base, 12 mixed enemies with faster reload.
  * **Level 5 (`IRON CITADEL`):** Heavy steel maze with destructible flanking routes, 14 enemies including 3-HP Heavy Tanks.

---

## 6. Audio, Performance & Mobile Guardrails

### 6.1. Procedural Web Audio (`AudioSynth.ts`)
* **Muted by default.** Only initialize/resume `AudioContext` when the user clicks the top-left Mute/Unmute HUD button.
* Synthesize all sounds with oscillators and short noise buffers (zero external `.mp3`/`.wav` assets):
  * `playDiskInsert()` / `playDiskEject()`: Short filtered noise burst + low mechanical click.
  * `playBlip()`, `playLaser()`, `playExplosion()`, `playLevelClear()`, `playGameOver()`: Clean 8-bit square/triangle sweeps.

### 6.2. Performance & Lifecycle
* **Zero Scroll Trapping:** Hero section height `h-[84vh] min-h-[600px] max-h-[860px]`. `OrbitControls.enableZoom = false` so wheel events always scroll the page.
* **Off-Screen Auto-Pause:** Attach an `IntersectionObserver` (`threshold: 0.05`) to the hero container. When off-screen, pause `requestAnimationFrame` for both `DeskScene` and `ScreenBridge`.
* **DPR Cap:** `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`.
* **Clean Teardown:** Properly dispose all Three.js geometries, materials, textures, and window event listeners on React unmount.

### 6.3. Mobile & Touch Fallback (`< 768px`)
* Lock camera straight-on to the CRT monitor (disable desk orbit and tiny disk raycasting).
* Render a compact, scrollable horizontal bar of monochrome disk pills directly below the canvas grouped by `WORK` and `ARCADE`.
* When an arcade disk is active on mobile, render a clean monochrome translucent **D-Pad + `FIRE` button** strip directly below the CRT so touch visitors can play every game comfortably.

---

## 7. Recommended Build Order for the Coding Agent

1. **Phase 1:** Build `DeskScene.ts`, `DeskGeometry.ts`, `CrtMaterial.ts`, and `HeroWorkbench.tsx` with clamped orbit, lamp shadow, wall frames, and `IntersectionObserver`.
2. **Phase 2:** Implement `ScreenBridge.ts`, `IdleBiosApp.ts`, `RaycastController.ts`, HTML tooltips, and the 4-state camera machine (`IDLE` / `INSERTING` / `PLAYING` / `EJECTING`) with `PAUSE` and `EJECT` HUD controls.
3. **Phase 3:** Build `ArcadeShell.ts` and `AudioSynth.ts`, then implement the 4 multi-level arcade games (`SnakeGame`, `SwarmGame`, `MazeGame`, `TankGame`).
4. **Phase 4:** Implement the 4 portfolio mini-apps (`BloomHubPosMini`, `LiloGardenMini`, `KlasikMini`, `AseetInspectorMini`) and wire up wall-frame clicks to the existing slide-over drawer.
5. **Phase 5:** Implement the `< 768px` mobile disk selector pills + touch D-pad/Fire controls, and verify zero scroll-trapping and clean unmount disposal.