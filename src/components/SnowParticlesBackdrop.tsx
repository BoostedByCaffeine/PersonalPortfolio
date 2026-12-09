'use client';

import { useEffect, useRef } from 'react';
import {
  WORKBENCH_ACTIVITY_EVENT,
  type WorkbenchActivityDetail,
} from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';

const SNOW_FRAME_INTERVAL_MS = 1000 / 30;
const SNOW_MAX_DPR = 1.25;

interface SnowFlake {
  x: number;
  y: number;
  tier: 0 | 1 | 2; // 0 = far, 1 = mid, 2 = near
  size: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  alpha: number;
  scrollParallax: number;
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function readDocumentDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

function hasOpenDialogModal(): boolean {
  if (typeof document === 'undefined') return false;
  return document.querySelector('[role="dialog"]') !== null;
}

function createSnowSprite(sizePx: number, forDarkSurface: boolean): HTMLCanvasElement {
  const offscreen = document.createElement('canvas');
  offscreen.width = sizePx;
  offscreen.height = sizePx;
  const ctx = offscreen.getContext('2d');
  if (ctx) {
    const r = sizePx / 2;
    const grad = ctx.createRadialGradient(r, r, r * 0.08, r, r, r);
    if (forDarkSurface) {
      grad.addColorStop(0, 'rgba(250, 250, 250, 0.96)');
      grad.addColorStop(0.55, 'rgba(228, 228, 231, 0.56)');
      grad.addColorStop(1, 'rgba(228, 228, 231, 0)');
    } else {
      // Crisp neutral monochrome gray flakes tailored for #FAFAFA gallery canvas
      grad.addColorStop(0, 'rgba(113, 113, 122, 0.68)');
      grad.addColorStop(0.52, 'rgba(161, 161, 170, 0.36)');
      grad.addColorStop(1, 'rgba(212, 212, 216, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return offscreen;
}

function createSnowField(isCompact: boolean): SnowFlake[] {
  const rand = createSeededRng(20261225);
  const counts: readonly [number, number, number] = isCompact
    ? [13, 10, 5]
    : [28, 20, 10];
  const flakes: SnowFlake[] = [];

  for (let tierIdx = 0; tierIdx < 3; tierIdx++) {
    const tier = tierIdx as 0 | 1 | 2;
    const count = counts[tier];
    for (let i = 0; i < count; i++) {
      const size =
        tier === 0
          ? 3.2 + rand() * 1.8
          : tier === 1
            ? 5.2 + rand() * 2.2
            : 7.4 + rand() * 2.6;
      const speedY =
        tier === 0
          ? 18 + rand() * 9
          : tier === 1
            ? 28 + rand() * 12
            : 40 + rand() * 14;
      const alpha =
        tier === 0
          ? 0.24 + rand() * 0.14
          : tier === 1
            ? 0.44 + rand() * 0.18
            : 0.68 + rand() * 0.18;

      flakes.push({
        x: rand(),
        y: rand(),
        tier,
        size,
        speedY,
        driftAmp: 10 + tier * 7 + rand() * 8,
        driftFreq: 0.38 + rand() * 0.44,
        phase: rand() * Math.PI * 2,
        alpha,
        scrollParallax: 0.04 + tier * 0.045,
      });
    }
  }

  return flakes;
}

/**
 * Calm editorial monochrome snowfall backdrop rendered exclusively during
 * active Christmas Mode (swapping out `GeometricParticlesBackdrop` cleanly so
 * only one 2D canvas ever runs). Uses 3 pre-baked offscreen radial sprites
 * with zero `ctx.shadowBlur`, strict in-canvas `ctx.clip()` below `#top`,
 * and automatic pause when hidden, covered by hero, or covered by a modal.
 */
export default function SnowParticlesBackdrop() {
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
    const flakes = createSnowField(isCompactViewport);

    // Pre-bake 3 sprite tiers for dark surfaces & 3 for light surfaces (zero shadowBlur)
    const darkSurfaceSprites = [
      createSnowSprite(8, true),
      createSnowSprite(12, true),
      createSnowSprite(18, true),
    ] as const;
    const lightSurfaceSprites = [
      createSnowSprite(8, false),
      createSnowSprite(12, false),
      createSnowSprite(18, false),
    ] as const;

    let width = Math.max(window.innerWidth, 320);
    let height = Math.max(window.innerHeight, 320);
    let dpr = Math.min(window.devicePixelRatio || 1, SNOW_MAX_DPR);
    let isDark = readDocumentDarkTheme();
    let isHidden = document.hidden;
    let isModalOpen = hasOpenDialogModal();
    let isMobileArcadePlaying = false;
    let rafId: number | null = null;
    let scrollSyncRafId: number | null = null;
    let lastTime = performance.now();
    let lastDrawTime = 0;
    let elapsed = 0;

    let clipTop = height;
    let footerTop = height * 2;
    let isHeroCoveringViewport = false;

    let pointerNormX = 0;
    let dampedWindX = 0;
    let dampedScrollY = window.scrollY;

    const syncCanvasSize = () => {
      width = Math.max(window.innerWidth, 320);
      height = Math.max(window.innerHeight, 320);
      dpr = Math.min(window.devicePixelRatio || 1, SNOW_MAX_DPR);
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

      const damp = animate ? 1 - Math.exp(-3.8 * dt) : 1;
      dampedWindX += (pointerNormX * 22 - dampedWindX) * damp;
      dampedScrollY +=
        (window.scrollY - dampedScrollY) *
        (animate ? 1 - Math.exp(-7.5 * dt) : 1);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, clipTop, width, clipHeight);
      ctx.clip();

      const spanW = width + 48;
      const spanH = height + 48;

      for (let i = 0; i < flakes.length; i++) {
        const flake = flakes[i];

        if (animate) {
          flake.y += (flake.speedY * dt) / Math.max(spanH, 1);
          flake.x += ((dampedWindX * (0.45 + flake.tier * 0.28)) * dt) / Math.max(spanW, 1);
          if (flake.y > 1) flake.y -= 1;
          if (flake.x > 1) flake.x -= 1;
          if (flake.x < 0) flake.x += 1;
        }

        const rawX =
          flake.x * spanW +
          Math.sin(elapsed * flake.driftFreq + flake.phase) * flake.driftAmp -
          24;
        const wrappedX = (((rawX + 24) % spanW) + spanW) % spanW - 24;

        const rawY = flake.y * spanH - dampedScrollY * flake.scrollParallax;
        const wrappedY = (((rawY % spanH) + spanH) % spanH) - 24;

        if (wrappedY + flake.size < clipTop) continue;

        const overDarkFooter = wrappedY >= footerTop;
        const useDarkSurfaceSprite = isDark || overDarkFooter;
        const sprite = useDarkSurfaceSprite
          ? darkSurfaceSprites[flake.tier]
          : lightSurfaceSprites[flake.tier];

        ctx.globalAlpha = useDarkSurfaceSprite
          ? flake.alpha * 0.86
          : Math.min(0.75, flake.alpha * 0.92);
        const half = flake.size * 0.5;
        ctx.drawImage(sprite, wrappedX - half, wrappedY - half, flake.size, flake.size);
      }

      ctx.globalAlpha = 1;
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

      if (lastDrawTime > 0 && now - lastDrawTime < SNOW_FRAME_INTERVAL_MS - 2) {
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
      pointerNormX = (event.clientX / Math.max(width, 1)) * 2 - 1;
    };

    const handlePointerLeave = () => {
      pointerNormX = 0;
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
      data-testid="snow-particles-backdrop"
      className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-200"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
