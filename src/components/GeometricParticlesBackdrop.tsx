'use client';

import { useEffect, useRef } from 'react';
import {
  createParticleField,
  getShapeWireframe,
  projectParticlePoint,
  type GeometricParticle,
  type ProjectedPoint,
} from '../lib/particles';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';

const FOCAL_LENGTH = 680;
const CURSOR_REPEL_RADIUS = 190;
const CURSOR_REPEL_STRENGTH = 34;

function readDocumentDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

export default function GeometricParticlesBackdrop() {
  const prefersReducedMotion = useSafeReducedMotion();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const hostEl = hostRef.current;
    const canvas = canvasRef.current;
    if (!hostEl || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isCompactViewport = window.innerWidth < 768;
    const particles: GeometricParticle[] = createParticleField(
      isCompactViewport ? 22 : 36,
      202604,
    );

    let width = Math.max(window.innerWidth, 320);
    let height = Math.max(window.innerHeight, 320);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let isDark = readDocumentDarkTheme();
    let isVisible = true;
    let isHidden = document.hidden;
    let rafId: number | null = null;
    let lastTime = performance.now();
    let elapsed = 0;

    // Smoothly damped cursor state (in viewport coordinates)
    let pointerActive = false;
    let pointerTargetX = width * 0.5;
    let pointerTargetY = height * 0.5;
    let pointerNormX = 0;
    let pointerNormY = 0;
    let dampedNormX = 0;
    let dampedNormY = 0;
    let dampedScrollY = window.scrollY;

    const syncCanvasSize = () => {
      width = Math.max(window.innerWidth, 320);
      height = Math.max(window.innerHeight, 320);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();

    const drawFrame = (dt: number, animate: boolean) => {
      ctx.clearRect(0, 0, width, height);

      const damp = animate ? 1 - Math.exp(-5.5 * dt) : 1;
      const targetNormX = pointerActive ? pointerNormX : 0;
      const targetNormY = pointerActive ? pointerNormY : 0;
      dampedNormX += (targetNormX - dampedNormX) * damp;
      dampedNormY += (targetNormY - dampedNormY) * damp;
      dampedScrollY += (window.scrollY - dampedScrollY) * (animate ? 1 - Math.exp(-8 * dt) : 1);

      const strokeRgb = isDark ? '228, 228, 231' : '24, 24, 27';
      const maxDim = Math.max(width, height);
      const spreadX = width * 0.56;
      const spreadY = height * 0.58;

      // Sort back-to-front so closer shapes subtly overlap distant ones
      const ordered = [...particles].sort((a, b) => b.depth - a.depth);

      for (const p of ordered) {
        if (animate) {
          const spinScale = 1 + p.spinBoost * 2.4;
          p.rotX += p.velRotX * dt * spinScale;
          p.rotY += p.velRotY * dt * spinScale;
          p.rotZ += p.velRotZ * dt * spinScale;
        }

        // Depth factor: 1.0 = closest, 0.0 = farthest
        const nearness = Math.max(0, Math.min(1, 1.48 - p.depth));
        const zWorld = 520 + p.depth * 360;

        // Ambient float + subtle vertical scroll parallax wrapped seamlessly inside viewport
        const driftX =
          Math.sin(elapsed * 0.32 + p.phase) * 16 +
          elapsed * p.driftSpeedX * 42;
        const rawDriftY =
          Math.cos(elapsed * 0.26 + p.phase * 1.3) * 14 -
          dampedScrollY * (0.045 + nearness * 0.055) -
          elapsed * p.driftSpeedY * 32;

        const spanY = height * 1.24;
        const baseScreenY = p.baseY * spreadY + rawDriftY;
        const wrappedY =
          ((((baseScreenY + spanY * 0.5) % spanY) + spanY) % spanY) -
          spanY * 0.5;

        const spanX = width * 1.18;
        const baseScreenX = p.baseX * spreadX + driftX;
        const wrappedX =
          ((((baseScreenX + spanX * 0.5) % spanX) + spanX) % spanX) -
          spanX * 0.5;

        // Global subtle cursor parallax shifted by depth
        const parallaxX = -dampedNormX * (14 + nearness * 24);
        const parallaxY = -dampedNormY * (12 + nearness * 18);

        const approxScreenX =
          width * 0.5 + (wrappedX + parallaxX) * (FOCAL_LENGTH / zWorld);
        const approxScreenY =
          height * 0.5 + (wrappedY + parallaxY) * (FOCAL_LENGTH / zWorld);

        // Soft local cursor repulsion + gentle spin boost
        let targetOffX = 0;
        let targetOffY = 0;
        let targetSpin = 0;
        if (pointerActive && animate) {
          const dx = approxScreenX - pointerTargetX;
          const dy = approxScreenY - pointerTargetY;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.01 && distSq < CURSOR_REPEL_RADIUS * CURSOR_REPEL_RADIUS) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / CURSOR_REPEL_RADIUS;
            const force = falloff * falloff * CURSOR_REPEL_STRENGTH * (0.55 + nearness * 0.65);
            targetOffX = (dx / dist) * force;
            targetOffY = (dy / dist) * force;
            targetSpin = falloff * 1.1;
          }
        }

        const repelDamp = animate ? 1 - Math.exp(-6.5 * dt) : 1;
        p.offsetX += (targetOffX - p.offsetX) * repelDamp;
        p.offsetY += (targetOffY - p.offsetY) * repelDamp;
        p.spinBoost += (targetSpin - p.spinBoost) * repelDamp;

        const center = {
          x: wrappedX + parallaxX + p.offsetX,
          y: wrappedY + parallaxY + p.offsetY,
          z: zWorld,
        };
        const rotation = { x: p.rotX, y: p.rotY, z: p.rotZ };
        const wireframe = getShapeWireframe(p.shape);
        const radius = p.size * (maxDim > 1440 ? 1.1 : 1);

        const projected: ProjectedPoint[] = wireframe.vertices.map((v) =>
          projectParticlePoint(
            v,
            center,
            rotation,
            radius,
            width,
            height,
            FOCAL_LENGTH,
          ),
        );

        const baseAlpha = isDark
          ? 0.065 + nearness * 0.105 + p.spinBoost * 0.055
          : 0.075 + nearness * 0.115 + p.spinBoost * 0.06;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Back face & 3D extrusion depth struts (softer architectural weight)
        ctx.strokeStyle = `rgba(${strokeRgb}, ${(baseAlpha * 0.48).toFixed(3)})`;
        ctx.lineWidth = 0.85 + nearness * 0.35;
        ctx.beginPath();
        for (const [a, b] of wireframe.depthEdges) {
          ctx.moveTo(projected[a].x, projected[a].y);
          ctx.lineTo(projected[b].x, projected[b].y);
        }
        ctx.stroke();

        // Crisp front face PlayStation symbol silhouette
        ctx.strokeStyle = `rgba(${strokeRgb}, ${baseAlpha.toFixed(3)})`;
        ctx.lineWidth = 1.15 + nearness * 0.55;
        ctx.beginPath();
        for (const [a, b] of wireframe.frontEdges) {
          ctx.moveTo(projected[a].x, projected[a].y);
          ctx.lineTo(projected[b].x, projected[b].y);
        }
        ctx.stroke();
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (now: number) => {
      rafId = null;
      if (!isVisible || isHidden || prefersReducedMotion) return;
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;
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
      if (isVisible && !isHidden) {
        if (rafId === null) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
      }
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
      if (prefersReducedMotion) {
        drawFrame(0, false);
      }
    };

    const handleVisibility = () => {
      isHidden = document.hidden;
      syncLoop();
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isVisible = entry.isIntersecting;
        syncLoop();
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(hostEl);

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

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    // Draw first frame immediately and kick off animation if motion allowed
    drawFrame(0, false);
    syncLoop();

    return () => {
      stopLoop();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-testid="geometric-particles-backdrop"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      <div className="sticky top-0 h-screen w-full">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
    </div>
  );
}
