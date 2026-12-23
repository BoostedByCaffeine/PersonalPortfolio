'use client';

import { useEffect, useRef } from 'react';
import {
  WORKBENCH_ACTIVITY_EVENT,
  type WorkbenchActivityDetail,
} from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';

export type AmbientEffectKind =
  | 'monsoon-rain'
  | 'dust-motes'
  | 'blueprint-drift';

interface AmbientPackBackdropProps {
  kind: AmbientEffectKind;
}

const FRAME_INTERVAL_MS = 1000 / 30;
const MAX_DPR = 1.25;

/**
 * Lightweight 30fps DPR-capped 2D ambient canvas for `monsoon-rain`,
 * `dust-motes`, and `blueprint-drift`. Automatically pauses when hidden,
 * under reduced motion, or during mobile CRT arcade gameplay.
 */
export default function AmbientPackBackdrop({
  kind,
}: AmbientPackBackdropProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(window.innerWidth, 320);
    let height = Math.max(window.innerHeight, 320);
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let isDark = document.documentElement.classList.contains('dark');
    let hidden = document.hidden;
    let mobileArcade = false;
    let rafId: number | null = null;
    let lastDraw = 0;

    const resize = () => {
      width = Math.max(window.innerWidth, 320);
      height = Math.max(window.innerHeight, 320);
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count =
      kind === 'monsoon-rain'
        ? Math.min(68, Math.round(width / 22))
        : kind === 'dust-motes'
          ? 34
          : 18;

    const items = Array.from({ length: count }, (_, i) => ({
      x: ((i * 197.3) % 1000) / 1000 * width,
      y: ((i * 313.7) % 1000) / 1000 * height,
      speed: 0.4 + ((i * 73) % 100) / 100,
      size: 1 + ((i * 41) % 30) / 10,
      phase: i * 0.9,
    }));

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (hidden || mobileArcade) return;
      if (!prefersReducedMotion && now - lastDraw < FRAME_INTERVAL_MS) return;
      lastDraw = now;

      ctx.clearRect(0, 0, width, height);

      if (kind === 'monsoon-rain') {
        ctx.strokeStyle = isDark
          ? 'rgba(186, 210, 240, 0.16)'
          : 'rgba(51, 65, 85, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const p of items) {
          if (!prefersReducedMotion) {
            p.y += 12 + p.speed * 10;
            p.x -= 2.6 + p.speed * 1.4;
            if (p.y > height + 24 || p.x < -24) {
              p.y = -20;
              p.x = Math.random() * (width + 180);
            }
          }
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 6, p.y + 20 + p.speed * 12);
        }
        ctx.stroke();
      } else if (kind === 'dust-motes') {
        for (const p of items) {
          if (!prefersReducedMotion) {
            p.phase += 0.015 * p.speed;
            p.y -= 0.22 * p.speed;
            p.x += Math.sin(p.phase) * 0.3;
            if (p.y < -12) {
              p.y = height + 12;
              p.x = Math.random() * width;
            }
          }
          const alpha = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(p.phase * 1.4));
          ctx.fillStyle = isDark
            ? `rgba(253, 230, 180, ${alpha.toFixed(3)})`
            : `rgba(120, 96, 62, ${(alpha * 0.75).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // blueprint-drift
        ctx.strokeStyle = isDark
          ? 'rgba(147, 197, 253, 0.11)'
          : 'rgba(30, 64, 175, 0.09)';
        ctx.lineWidth = 1;
        for (const p of items) {
          if (!prefersReducedMotion) {
            p.phase += 0.008;
            p.x += 0.18 * p.speed;
            p.y -= 0.1 * p.speed;
            if (p.x > width + 40) p.x = -40;
            if (p.y < -40) p.y = height + 40;
          }
          const s = 6 + p.size * 3.5;
          ctx.beginPath();
          ctx.moveTo(p.x - s, p.y);
          ctx.lineTo(p.x + s, p.y);
          ctx.moveTo(p.x, p.y - s);
          ctx.lineTo(p.x, p.y + s);
          ctx.stroke();
        }
      }

      if (prefersReducedMotion && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onVisibility = () => {
      hidden = document.hidden;
    };
    const onWorkbench = (event: Event) => {
      const detail = (event as CustomEvent<WorkbenchActivityDetail>).detail;
      mobileArcade = Boolean(detail?.playing && detail?.mobile);
    };
    const observer = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener(WORKBENCH_ACTIVITY_EVENT, onWorkbench);
    rafId = window.requestAnimationFrame(draw);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener(WORKBENCH_ACTIVITY_EVENT, onWorkbench);
    };
  }, [kind, prefersReducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
