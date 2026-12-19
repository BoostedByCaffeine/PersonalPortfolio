'use client';

import { useEffect, useRef } from 'react';
import {
  createPresetParticleField,
  getExtendedWireframe,
  projectParticlePoint,
  type GeometricParticle,
  type ProjectedPoint,
} from '../lib/particles';
import {
  WORKBENCH_ACTIVITY_EVENT,
  type WorkbenchActivityDetail,
} from '../lib/telemetry';
import {
  DEFAULT_THEME_AND_PARTICLES_CONFIG,
  hexToRgbTuple,
  type CmsParticleConfig,
} from '../lib/themeAndParticles';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import { KONAMI_BURST_EVENT } from '../lib/witty';

const FOCAL_LENGTH = 680;
const CURSOR_RADIUS = 205;
const CURSOR_STRENGTH = 40;
const CONSTELLATION_LINK_DIST = 165;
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

function resolveStrokeRgb(
  config: CmsParticleConfig,
  slot: 0 | 1 | 2,
  useLightStroke: boolean,
): string {
  if (config.palette.mode === 'custom') {
    const chosen =
      slot === 0
        ? useLightStroke
          ? config.palette.primaryDark
          : config.palette.primaryLight
        : slot === 1
          ? config.palette.secondaryColor
          : config.palette.accentColor;
    const [r, g, b] = hexToRgbTuple(chosen);
    return `${r}, ${g}, ${b}`;
  }
  return useLightStroke ? '228, 228, 231' : '24, 24, 27';
}

export interface GeometricParticlesBackdropProps {
  config?: CmsParticleConfig;
  /** Optional embedded sandbox preview mode used inside /admin Theme & Particles editor. */
  previewMode?: boolean;
}

/**
 * Full-page fixed (or embedded preview) 6-preset particle layer:
 * PS Wireframes, 3D Polyhedra, Constellation Mesh, Code & Pixel Glyphs,
 * Orbital Bokeh, and Custom Mix—with owner-controlled density, speed, scale,
 * opacity, motion profiles, cursor physics, and custom multi-color palettes.
 */
export default function GeometricParticlesBackdrop({
  config = DEFAULT_THEME_AND_PARTICLES_CONFIG.particles,
  previewMode = false,
}: GeometricParticlesBackdropProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const layerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!config.enabled && !previewMode) return;
    const layerEl = layerRef.current;
    const canvas = canvasRef.current;
    if (!layerEl || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isCompactViewport = previewMode ? false : window.innerWidth < 768;
    const particles: GeometricParticle[] = createPresetParticleField(
      config,
      isCompactViewport,
      202604,
    );
    particles.sort((a, b) => b.depth - a.depth);
    const wireframes = particles.map((p) => getExtendedWireframe(p.extendedShape));

    let width = previewMode
      ? Math.max(layerEl.clientWidth, 280)
      : Math.max(window.innerWidth, 320);
    let height = previewMode
      ? Math.max(layerEl.clientHeight, 180)
      : Math.max(window.innerHeight, 320);
    let dpr = Math.min(window.devicePixelRatio || 1, PARTICLE_MAX_DPR);
    let isDark = readDocumentDarkTheme();
    let isHidden = document.hidden;
    let isModalOpen = previewMode ? false : hasOpenDialogModal();
    let isMobileArcadePlaying = false;
    let rafId: number | null = null;
    let scrollSyncRafId: number | null = null;
    let lastTime = performance.now();
    let lastDrawTime = 0;
    let elapsed = 0;

    let clipTop = previewMode ? 0 : height;
    let footerTop = previewMode ? height + 200 : height * 2;
    let isHeroCoveringViewport = false;
    let burstEnergy = 0;

    let pointerActive = false;
    let pointerTargetX = width * 0.5;
    let pointerTargetY = height * 0.5;
    let pointerNormX = 0;
    let pointerNormY = 0;
    let dampedNormX = 0;
    let dampedNormY = 0;
    let dampedScrollY = previewMode ? 0 : window.scrollY;

    const scratchCenter = { x: 0, y: 0, z: 0 };
    const scratchRotation = { x: 0, y: 0, z: 0 };
    const maxVertices = wireframes.reduce(
      (max, wf) => Math.max(max, wf ? wf.vertices.length : 0),
      0,
    );
    const projected: ProjectedPoint[] = new Array(Math.max(1, maxVertices));
    const nodeScreenCoords: { x: number; y: number; rgb: string; nearness: number }[] = [];

    const syncCanvasSize = () => {
      width = previewMode
        ? Math.max(layerEl.clientWidth, 280)
        : Math.max(window.innerWidth, 320);
      height = previewMode
        ? Math.max(layerEl.clientHeight, 180)
        : Math.max(window.innerHeight, 320);
      dpr = Math.min(window.devicePixelRatio || 1, PARTICLE_MAX_DPR);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const syncClipBounds = () => {
      if (previewMode) {
        clipTop = 0;
        footerTop = height + 200;
        isHeroCoveringViewport = false;
        layerEl.style.opacity = '1';
        return;
      }
      const heroEl = document.getElementById('top');
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect();
        clipTop = Math.max(0, Math.min(height, Math.round(rect.bottom)));
      } else {
        clipTop = 0;
      }

      const footerEl = document.getElementById('contact');
      footerTop = footerEl ? footerEl.getBoundingClientRect().top : height + 200;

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
      if (!previewMode) {
        dampedScrollY +=
          (window.scrollY - dampedScrollY) *
          (animate ? 1 - Math.exp(-8.5 * dt) : 1);
      }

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
      const repelRadiusSq = CURSOR_RADIUS * CURSOR_RADIUS;
      const repelDamp = animate ? 1 - Math.exp(-6.5 * dt) : 1;
      const largeDimScale = !previewMode && maxDim > 1440 ? 1.12 : 1;
      const burstRadiusScale = 1 + burstEnergy * 0.25;
      const speedMul = config.speed;
      const scaleMul = config.scale;
      const baseOpacityFactor = config.opacity / 0.16;

      nodeScreenCoords.length = 0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let idx = 0; idx < particles.length; idx++) {
        const p = particles[idx];
        const wireframe = wireframes[idx];

        if (animate) {
          const spinScale = (1 + p.spinBoost * 2.4 + burstEnergy * 9.5) * speedMul;
          p.rotX += p.velRotX * dt * spinScale;
          p.rotY += p.velRotY * dt * spinScale;
          p.rotZ += p.velRotZ * dt * spinScale;
        }

        const nearness = Math.max(0, Math.min(1, 1.48 - p.depth));
        const zWorld = 520 + p.depth * 360;
        const t = elapsed * speedMul;

        // Owner-selected motion mode
        let driftX = 0;
        let rawDriftY = 0;
        if (config.motionMode === 'orbit') {
          const orbitR = 26 + nearness * 34;
          driftX = Math.cos(t * 0.42 + p.phase) * orbitR;
          rawDriftY =
            Math.sin(t * 0.36 + p.phase) * (orbitR * 0.72) -
            dampedScrollY * (0.05 + nearness * 0.05);
        } else if (config.motionMode === 'rise') {
          driftX = Math.sin(t * 0.55 + p.phase) * 18;
          rawDriftY =
            -t * (28 + nearness * 36) -
            dampedScrollY * (0.06 + nearness * 0.06);
        } else if (config.motionMode === 'wave') {
          driftX = Math.sin(t * 0.48 + p.baseY * 3.1 + p.phase) * 44;
          rawDriftY =
            Math.cos(t * 0.36 + p.baseX * 2.6 + p.phase) * 26 -
            dampedScrollY * (0.05 + nearness * 0.06);
        } else {
          driftX =
            Math.sin(t * 0.34 + p.phase) * 16 + t * p.driftSpeedX * 42;
          rawDriftY =
            Math.cos(t * 0.28 + p.phase * 1.3) * 14 -
            dampedScrollY * (0.06 + nearness * 0.07) -
            t * p.driftSpeedY * 32;
        }

        const baseScreenY = p.baseY * spreadY + rawDriftY;
        const wrappedY =
          ((((baseScreenY + spanY * 0.5) % spanY) + spanY) % spanY) -
          spanY * 0.5;
        const baseScreenX = p.baseX * spreadX + driftX;
        const wrappedX =
          ((((baseScreenX + spanX * 0.5) % spanX) + spanX) % spanX) -
          spanX * 0.5;

        const burstPushX = wrappedX * burstEnergy * 0.22;
        const burstPushY = wrappedY * burstEnergy * 0.22;
        const parallaxX =
          (config.cursorMode === 'off'
            ? 0
            : -dampedNormX * (14 + nearness * 24)) + burstPushX;
        const parallaxY =
          (config.cursorMode === 'off'
            ? 0
            : -dampedNormY * (12 + nearness * 18)) + burstPushY;

        const perspective = FOCAL_LENGTH / zWorld;
        const approxScreenX = halfWidth + (wrappedX + parallaxX) * perspective;
        const approxScreenY = halfHeight + (wrappedY + parallaxY) * perspective;

        if (approxScreenY + p.size * scaleMul * 2.5 < clipTop) {
          continue;
        }

        // Configurable cursor physics: repel / attract / swirl / off
        let targetOffX = 0;
        let targetOffY = 0;
        let targetSpin = 0;
        if (pointerActive && animate && config.cursorMode !== 'off') {
          const dx = approxScreenX - pointerTargetX;
          const dy = approxScreenY - pointerTargetY;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.01 && distSq < repelRadiusSq) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / CURSOR_RADIUS;
            const force =
              falloff *
              falloff *
              CURSOR_STRENGTH *
              (0.55 + nearness * 0.65);
            if (config.cursorMode === 'repel') {
              targetOffX = (dx / dist) * force;
              targetOffY = (dy / dist) * force;
            } else if (config.cursorMode === 'attract') {
              targetOffX = -(dx / dist) * force;
              targetOffY = -(dy / dist) * force;
            } else if (config.cursorMode === 'swirl') {
              targetOffX = (-dy / dist) * force * 1.15;
              targetOffY = (dx / dist) * force * 1.15;
            }
            targetSpin = falloff * 1.25;
          }
        }

        p.offsetX += (targetOffX - p.offsetX) * repelDamp;
        p.offsetY += (targetOffY - p.offsetY) * repelDamp;
        p.spinBoost += (targetSpin - p.spinBoost) * repelDamp;

        const overDarkFooter = !previewMode && approxScreenY >= footerTop;
        const useLightStroke = isDark || overDarkFooter;
        const strokeRgb = resolveStrokeRgb(config, p.colorSlot, useLightStroke);
        const rawAlpha =
          (useLightStroke ? 0.07 + nearness * 0.11 : 0.08 + nearness * 0.12) *
            baseOpacityFactor +
          p.spinBoost * 0.06 +
          burstEnergy * 0.14;
        const alpha = Math.max(0.02, Math.min(0.75, rawAlpha));

        const finalX = approxScreenX + p.offsetX * perspective;
        const finalY = approxScreenY + p.offsetY * perspective;
        const radius = p.size * largeDimScale * scaleMul * burstRadiusScale;

        if (p.extendedShape === 'node') {
          nodeScreenCoords.push({ x: finalX, y: finalY, rgb: strokeRgb, nearness });
          ctx.fillStyle = `rgba(${strokeRgb}, ${Math.min(0.85, alpha * 1.5).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(finalX, finalY, Math.max(2, (2.4 + nearness * 2.1) * scaleMul), 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        if (p.extendedShape === 'bokeh') {
          const pulse = 0.86 + Math.sin(t * 1.2 + p.phase) * 0.14;
          const r = radius * 1.35 * pulse;
          const grad = ctx.createRadialGradient(finalX, finalY, 0, finalX, finalY, r);
          grad.addColorStop(0, `rgba(${strokeRgb}, ${Math.min(0.65, alpha * 1.25).toFixed(3)})`);
          grad.addColorStop(0.45, `rgba(${strokeRgb}, ${(alpha * 0.42).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${strokeRgb}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(finalX, finalY, r, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        if (p.extendedShape === 'glyph') {
          ctx.save();
          ctx.translate(finalX, finalY);
          ctx.rotate(Math.sin(p.rotZ) * 0.28);
          ctx.fillStyle = `rgba(${strokeRgb}, ${Math.min(0.78, alpha * 1.35).toFixed(3)})`;
          ctx.font = `600 ${Math.round(Math.max(10, radius * 0.92))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.glyph, 0, 0);
          ctx.restore();
          continue;
        }

        if (!wireframe) continue;

        scratchCenter.x = wrappedX + parallaxX + p.offsetX;
        scratchCenter.y = wrappedY + parallaxY + p.offsetY;
        scratchCenter.z = zWorld;
        scratchRotation.x = p.rotX;
        scratchRotation.y = p.rotY;
        scratchRotation.z = p.rotZ;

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

        ctx.strokeStyle = `rgba(${strokeRgb}, ${(alpha * 0.48).toFixed(3)})`;
        ctx.lineWidth = 0.85 + nearness * 0.35;
        ctx.beginPath();
        for (const [a, b] of wireframe.depthEdges) {
          ctx.moveTo(projected[a].x, projected[a].y);
          ctx.lineTo(projected[b].x, projected[b].y);
        }
        ctx.stroke();

        ctx.strokeStyle = `rgba(${strokeRgb}, ${Math.min(0.72, alpha).toFixed(3)})`;
        ctx.lineWidth = 1.15 + nearness * 0.55;
        ctx.beginPath();
        for (const [a, b] of wireframe.frontEdges) {
          ctx.moveTo(projected[a].x, projected[a].y);
          ctx.lineTo(projected[b].x, projected[b].y);
        }
        ctx.stroke();
      }

      // Constellation proximity edges
      if (nodeScreenCoords.length > 1) {
        const linkMax = previewMode ? 115 : CONSTELLATION_LINK_DIST;
        const linkMaxSq = linkMax * linkMax;
        ctx.lineWidth = 0.9;
        for (let i = 0; i < nodeScreenCoords.length; i++) {
          const a = nodeScreenCoords[i];
          for (let j = i + 1; j < nodeScreenCoords.length; j++) {
            const b = nodeScreenCoords[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < linkMaxSq) {
              const dist = Math.sqrt(dSq);
              const lineAlpha =
                (1 - dist / linkMax) * Math.min(0.45, config.opacity * 1.45);
              ctx.strokeStyle = `rgba(${a.rgb}, ${lineAlpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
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
      if (previewMode || scrollSyncRafId !== null) return;
      scrollSyncRafId = requestAnimationFrame(() => {
        scrollSyncRafId = null;
        syncClipBounds();
        if (prefersReducedMotion) drawFrame(0, false);
        else syncLoop();
      });
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (previewMode) {
        const rect = layerEl.getBoundingClientRect();
        pointerActive = true;
        pointerTargetX = event.clientX - rect.left;
        pointerTargetY = event.clientY - rect.top;
        pointerNormX = (pointerTargetX / Math.max(width, 1)) * 2 - 1;
        pointerNormY = (pointerTargetY / Math.max(height, 1)) * 2 - 1;
        return;
      }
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
      if (prefersReducedMotion) drawFrame(0, false);
      else syncLoop();
    };

    const handleVisibility = () => {
      isHidden = document.hidden;
      syncLoop();
    };

    const handleKonamiBurst = () => {
      if (previewMode) return;
      burstEnergy = 1;
      if (!prefersReducedMotion) syncLoop();
    };

    const themeObserver = new MutationObserver(() => {
      const nextDark = readDocumentDarkTheme();
      if (nextDark !== isDark) {
        isDark = nextDark;
        if (prefersReducedMotion) drawFrame(0, false);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const modalObserver = previewMode
      ? null
      : new MutationObserver(() => {
          const nextModalOpen = hasOpenDialogModal();
          if (nextModalOpen !== isModalOpen) {
            isModalOpen = nextModalOpen;
            syncLoop();
          }
        });
    modalObserver?.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['role'],
    });

    const handleWorkbenchActivity = (event: Event) => {
      if (previewMode) return;
      const detail = (event as CustomEvent<WorkbenchActivityDetail>).detail;
      const nextPaused = Boolean(detail?.playing && detail?.mobile);
      if (nextPaused !== isMobileArcadePlaying) {
        isMobileArcadePlaying = nextPaused;
        syncLoop();
      }
    };

    const pointerTarget: EventTarget = previewMode ? layerEl : window;
    pointerTarget.addEventListener('pointermove', handlePointerMove as EventListener, {
      passive: true,
    });
    pointerTarget.addEventListener('pointerleave', handlePointerLeave as EventListener, {
      passive: true,
    });
    window.addEventListener('resize', handleResize, { passive: true });
    if (!previewMode) {
      window.addEventListener('scroll', handleScroll, { passive: true });
      window.addEventListener(KONAMI_BURST_EVENT, handleKonamiBurst);
      window.addEventListener(WORKBENCH_ACTIVITY_EVENT, handleWorkbenchActivity);
    }
    document.addEventListener('visibilitychange', handleVisibility);

    drawFrame(0, false);
    syncLoop();

    return () => {
      stopLoop();
      if (scrollSyncRafId !== null) {
        cancelAnimationFrame(scrollSyncRafId);
        scrollSyncRafId = null;
      }
      themeObserver.disconnect();
      modalObserver?.disconnect();
      pointerTarget.removeEventListener(
        'pointermove',
        handlePointerMove as EventListener,
      );
      pointerTarget.removeEventListener(
        'pointerleave',
        handlePointerLeave as EventListener,
      );
      window.removeEventListener('resize', handleResize);
      if (!previewMode) {
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener(KONAMI_BURST_EVENT, handleKonamiBurst);
        window.removeEventListener(
          WORKBENCH_ACTIVITY_EVENT,
          handleWorkbenchActivity,
        );
      }
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [config, prefersReducedMotion, previewMode]);

  if (!config.enabled && !previewMode) {
    return null;
  }

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      data-testid="geometric-particles-backdrop"
      data-particle-preset={config.preset}
      className={
        previewMode
          ? 'relative h-full w-full overflow-hidden'
          : 'pointer-events-none fixed inset-0 z-0 transition-opacity duration-200'
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
