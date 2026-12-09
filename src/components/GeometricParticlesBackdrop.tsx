'use client';

import { useEffect, useRef } from 'react';
import {
  createParticleField,
  getShapeWireframe,
  projectParticlePoint,
  type GeometricParticle,
  type ProjectedPoint,
} from '../lib/particles';
import {
  WORKBENCH_ACTIVITY_EVENT,
  type WorkbenchActivityDetail,
} from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import { KONAMI_BURST_EVENT } from '../lib/witty';

const FOCAL_LENGTH = 680;
const CURSOR_REPEL_RADIUS = 195;
const CURSOR_REPEL_STRENGTH = 36;
// Calm ambient particle drift runs cleanly at 30fps (~33ms), halving 2D canvas fill & CPU cost
const AMBIENT_FRAME_INTERVAL_MS = 1000 / 30;
const PARTICLE_MAX_DPR = 1.25;

function readDocumentDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

function hasOpenDialogModal(): boolean {
  if (typeof document === 'undefined') return false;
  return document.querySelector('[role="dialog"]') !== null;
}

/**
 * Full-page fixed 3D PlayStation-symbol particle layer (`×`, `○`, `△`, `□`).
 * Dynamically clips below `<section id="top">` (the 3D Hero) so shapes float cleanly
 * behind EVERY section below the hero with zero WebGL contention and paused execution
 * when the hero covers the viewport, the tab is hidden, or a modal/drawer is open.
 */
export default function GeometricParticlesBackdrop() {
  const prefersReducedMotion = useSafeReducedMotion();
  const layerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const layerEl = layerRef.current;
    const canvas = canvasRef.current;
    if (!layerEl || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isCompactViewport = window.innerWidth < 768;
    const particles: GeometricParticle[] = createParticleField(
      isCompactViewport ? 22 : 36,
      202604,
    );
    // Pre-sort back-to-front once so we never copy/sort on every animation frame
    particles.sort((a, b) => b.depth - a.depth);
    const wireframes = particles.map((p) => getShapeWireframe(p.shape));

    let width = Math.max(window.innerWidth, 320);
    let height = Math.max(window.innerHeight, 320);
    let dpr = Math.min(window.devicePixelRatio || 1, PARTICLE_MAX_DPR);
    let isDark = readDocumentDarkTheme();
    let isHidden = document.hidden;
    let isModalOpen = hasOpenDialogModal();
    let isMobileArcadePlaying = false;
    let rafId: number | null = null;
    let scrollSyncRafId: number | null = null;
    let lastTime = performance.now();
    let lastDrawTime = 0;
    let elapsed = 0;

    // Region boundaries in viewport coordinates
    let clipTop = height;
    let footerTop = height * 2;
    let isHeroCoveringViewport = false;

    // Konami Easter-egg celebratory hyper-spin burst energy (0..1)
    let burstEnergy = 0;

    // Smoothly damped cursor & scroll state
    let pointerActive = false;
    let pointerTargetX = width * 0.5;
    let pointerTargetY = height * 0.5;
    let pointerNormX = 0;
    let pointerNormY = 0;
    let dampedNormX = 0;
    let dampedNormY = 0;
    let dampedScrollY = window.scrollY;

    // Reusable scratch vectors & pre-allocated projection buffer to eliminate GC churn
    const scratchCenter = { x: 0, y: 0, z: 0 };
    const scratchRotation = { x: 0, y: 0, z: 0 };
    const maxVertices = wireframes.reduce(
      (max, wf) => Math.max(max, wf.vertices.length),
      0,
    );
    const projected: ProjectedPoint[] = new Array(maxVertices);

    const syncCanvasSize = () => {
      width = Math.max(window.innerWidth, 320);
      height = Math.max(window.innerHeight, 320);
      dpr = Math.min(window.devicePixelRatio || 1, PARTICLE_MAX_DPR);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const syncClipBounds = () => {
      const heroEl = document.getElementById('top');
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect();
        clipTop = Math.max(0, Math.min(height, Math.round(rect.bottom)));
      } else {
        clipTop = 0;
      }

      const footerEl = document.getElementById('contact');
      if (footerEl) {
        footerTop = footerEl.getBoundingClientRect().top;
      } else {
        footerTop = height + 200;
      }

      const nextCovered = clipTop >= height - 2;
      layerEl.style.opacity = nextCovered ? '0' : '1';
      isHeroCoveringViewport = nextCovered;
    };

    syncCanvasSize();
    syncClipBounds();

    const drawFrame = (dt: number, animate: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const clipHeight = Math.max(0, height - clipTop);
      if (isHeroCoveringViewport || clipHeight <= 0) return;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, clipTop, width, clipHeight);
      ctx.clip();

      const damp = animate ? 1 - Math.exp(-5.5 * dt) : 1;
      const targetNormX = pointerActive ? pointerNormX : 0;
      const targetNormY = pointerActive ? pointerNormY : 0;
      dampedNormX += (targetNormX - dampedNormX) * damp;
      dampedNormY += (targetNormY - dampedNormY) * damp;
      dampedScrollY +=
        (window.scrollY - dampedScrollY) *
        (animate ? 1 - Math.exp(-8.5 * dt) : 1);

      if (animate && burstEnergy > 0.002) {
        burstEnergy *= Math.exp(-1.35 * dt);
        if (burstEnergy < 0.002) burstEnergy = 0;
      }

      const maxDim = Math.max(width, height);
      const spreadX = width * 0.56;
      const spreadY = height * 0.58;
      const spanY = height * 1.24;
      const spanX = width * 1.18;
      const halfWidth = width * 0.5;
      const halfHeight = height * 0.5;
      const repelRadiusSq = CURSOR_REPEL_RADIUS * CURSOR_REPEL_RADIUS;
      const repelDamp = animate ? 1 - Math.exp(-6.5 * dt) : 1;
      const largeDimScale = maxDim > 1440 ? 1.12 : 1;
      const burstRadiusScale = 1 + burstEnergy * 0.25;

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let idx = 0; idx < particles.length; idx++) {
        const p = particles[idx];
        const wireframe = wireframes[idx];

        if (animate) {
          const spinScale = 1 + p.spinBoost * 2.4 + burstEnergy * 9.5;
          p.rotX += p.velRotX * dt * spinScale;
          p.rotY += p.velRotY * dt * spinScale;
          p.rotZ += p.velRotZ * dt * spinScale;
        }

        const nearness = Math.max(0, Math.min(1, 1.48 - p.depth));
        const zWorld = 520 + p.depth * 360;

        // Ambient float + vertical scroll parallax wrapped seamlessly across viewport
        const driftX =
          Math.sin(elapsed * 0.34 + p.phase) * 16 +
          elapsed * p.driftSpeedX * 42;
        const rawDriftY =
          Math.cos(elapsed * 0.28 + p.phase * 1.3) * 14 -
          dampedScrollY * (0.06 + nearness * 0.07) -
          elapsed * p.driftSpeedY * 32;

        const baseScreenY = p.baseY * spreadY + rawDriftY;
        const wrappedY =
          ((((baseScreenY + spanY * 0.5) % spanY) + spanY) % spanY) -
          spanY * 0.5;

        const baseScreenX = p.baseX * spreadX + driftX;
        const wrappedX =
          ((((baseScreenX + spanX * 0.5) % spanX) + spanX) % spanX) -
          spanX * 0.5;

        // Global subtle cursor parallax shifted by depth + Konami radial expansion
        const burstPushX = wrappedX * burstEnergy * 0.22;
        const burstPushY = wrappedY * burstEnergy * 0.22;
        const parallaxX = -dampedNormX * (14 + nearness * 24) + burstPushX;
        const parallaxY = -dampedNormY * (12 + nearness * 18) + burstPushY;

        const perspective = FOCAL_LENGTH / zWorld;
        const approxScreenX = halfWidth + (wrappedX + parallaxX) * perspective;
        const approxScreenY = halfHeight + (wrappedY + parallaxY) * perspective;

        // Skip shapes strictly above the hero clip boundary for extra fill-rate savings
        if (approxScreenY + p.size * 2.2 < clipTop) {
          continue;
        }

        // Soft local cursor repulsion + gentle spin boost
        let targetOffX = 0;
        let targetOffY = 0;
        let targetSpin = 0;
        if (pointerActive && animate) {
          const dx = approxScreenX - pointerTargetX;
          const dy = approxScreenY - pointerTargetY;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.01 && distSq < repelRadiusSq) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / CURSOR_REPEL_RADIUS;
            const force =
              falloff *
              falloff *
              CURSOR_REPEL_STRENGTH *
              (0.55 + nearness * 0.65);
            targetOffX = (dx / dist) * force;
            targetOffY = (dy / dist) * force;
            targetSpin = falloff * 1.2;
          }
        }

        p.offsetX += (targetOffX - p.offsetX) * repelDamp;
        p.offsetY += (targetOffY - p.offsetY) * repelDamp;
        p.spinBoost += (targetSpin - p.spinBoost) * repelDamp;

        scratchCenter.x = wrappedX + parallaxX + p.offsetX;
        scratchCenter.y = wrappedY + parallaxY + p.offsetY;
        scratchCenter.z = zWorld;
        scratchRotation.x = p.rotX;
        scratchRotation.y = p.rotY;
        scratchRotation.z = p.rotZ;

        const radius = p.size * largeDimScale * burstRadiusScale;

        for (let vi = 0; vi < wireframe.vertices.length; vi++) {
          projected[vi] = projectParticlePoint(
            wireframe.vertices[vi],
            scratchCenter,
            scratchRotation,
            radius,
            width,
            height,
            FOCAL_LENGTH,
          );
        }

        // Automatically flip to silver-gray strokes over the dark #09090B footer band
        const overDarkFooter = approxScreenY >= footerTop;
        const useLightStroke = isDark || overDarkFooter;
        const strokeRgb = useLightStroke ? '228, 228, 231' : '24, 24, 27';
        const baseAlpha = useLightStroke
          ? 0.07 + nearness * 0.11 + p.spinBoost * 0.055 + burstEnergy * 0.14
          : 0.08 + nearness * 0.12 + p.spinBoost * 0.06 + burstEnergy * 0.14;

        // Back face & 3D extrusion depth struts
        ctx.strokeStyle = `rgba(${strokeRgb}, ${(baseAlpha * 0.48).toFixed(3)})`;
        ctx.lineWidth = 0.85 + nearness * 0.35;
        ctx.beginPath();
        for (const [a, b] of wireframe.depthEdges) {
          ctx.moveTo(projected[a].x, projected[a].y);
          ctx.lineTo(projected[b].x, projected[b].y);
        }
        ctx.stroke();

        // Crisp front face PlayStation symbol silhouette
        ctx.strokeStyle = `rgba(${strokeRgb}, ${Math.min(0.45, baseAlpha).toFixed(3)})`;
        ctx.lineWidth = 1.15 + nearness * 0.55;
        ctx.beginPath();
        for (const [a, b] of wireframe.frontEdges) {
          ctx.moveTo(projected[a].x, projected[a].y);
          ctx.lineTo(projected[b].x, projected[b].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const canAnimate = () =>
      !isHidden &&
      !prefersReducedMotion &&
      !isHeroCoveringViewport &&
      !isModalOpen &&
      !isMobileArcadePlaying;

    const tick = (now: number) => {
      rafId = null;
      if (!canAnimate()) return;

      const minInterval = burstEnergy > 0.05 ? 16 : AMBIENT_FRAME_INTERVAL_MS;
      if (lastDrawTime > 0 && now - lastDrawTime < minInterval - 2) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.066);
      lastTime = now;
      lastDrawTime = now;
      elapsed += dt;
      drawFrame(dt, true);
      rafId = requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (prefersReducedMotion) {
        stopLoop();
        drawFrame(0, false);
        return;
      }
      if (canAnimate()) {
        if (rafId === null) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
      }
    };

    const handleScroll = () => {
      if (scrollSyncRafId !== null) return;
      scrollSyncRafId = requestAnimationFrame(() => {
        scrollSyncRafId = null;
        syncClipBounds();
        if (prefersReducedMotion) {
          drawFrame(0, false);
        } else {
          syncLoop();
        }
      });
    };

    const handlePointerMove = (event: PointerEvent) => {
      pointerActive = true;
      pointerTargetX = event.clientX;
      pointerTargetY = event.clientY;
      pointerNormX = (event.clientX / Math.max(width, 1)) * 2 - 1;
      pointerNormY = (event.clientY / Math.max(height, 1)) * 2 - 1;
    };

    const handlePointerLeave = () => {
      pointerActive = false;
    };

    const handleResize = () => {
      syncCanvasSize();
      syncClipBounds();
      if (prefersReducedMotion) {
        drawFrame(0, false);
      } else {
        syncLoop();
      }
    };

    const handleVisibility = () => {
      isHidden = document.hidden;
      syncLoop();
    };

    const handleKonamiBurst = () => {
      burstEnergy = 1;
      if (!prefersReducedMotion) {
        syncLoop();
      }
    };

    const themeObserver = new MutationObserver(() => {
      const nextDark = readDocumentDarkTheme();
      if (nextDark !== isDark) {
        isDark = nextDark;
        if (prefersReducedMotion) {
          drawFrame(0, false);
        }
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const modalObserver = new MutationObserver(() => {
      const nextModalOpen = hasOpenDialogModal();
      if (nextModalOpen !== isModalOpen) {
        isModalOpen = nextModalOpen;
        syncLoop();
      }
    });
    modalObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['role'],
    });

    const handleCanvasContextLost = (event: Event) => {
      event.preventDefault();
      stopLoop();
    };

    const handleCanvasContextRestored = () => {
      syncCanvasSize();
      syncClipBounds();
      drawFrame(0, false);
      syncLoop();
    };

    const handleWorkbenchActivity = (event: Event) => {
      const detail = (event as CustomEvent<WorkbenchActivityDetail>).detail;
      const nextPaused = Boolean(detail?.playing && detail?.mobile);
      if (nextPaused !== isMobileArcadePlaying) {
        isMobileArcadePlaying = nextPaused;
        syncLoop();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener(KONAMI_BURST_EVENT, handleKonamiBurst);
    window.addEventListener(WORKBENCH_ACTIVITY_EVENT, handleWorkbenchActivity);
    document.addEventListener('visibilitychange', handleVisibility);
    canvas.addEventListener('contextlost', handleCanvasContextLost);
    canvas.addEventListener('contextrestored', handleCanvasContextRestored);

    drawFrame(0, false);
    syncLoop();

    return () => {
      stopLoop();
      if (scrollSyncRafId !== null) {
        cancelAnimationFrame(scrollSyncRafId);
        scrollSyncRafId = null;
      }
      themeObserver.disconnect();
      modalObserver.disconnect();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener(KONAMI_BURST_EVENT, handleKonamiBurst);
      window.removeEventListener(WORKBENCH_ACTIVITY_EVENT, handleWorkbenchActivity);
      document.removeEventListener('visibilitychange', handleVisibility);
      canvas.removeEventListener('contextlost', handleCanvasContextLost);
      canvas.removeEventListener('contextrestored', handleCanvasContextRestored);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      data-testid="geometric-particles-backdrop"
      className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-200"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
