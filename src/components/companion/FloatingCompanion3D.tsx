'use client';

import { Bot, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CmsCompanionConfig } from '../../lib/companionConfig';
import {
  COMPANION_OPEN_CHAT_EVENT,
  dispatchOpenCompanionChat,
} from '../../lib/companionConfig';
import {
  WORKBENCH_ACTIVITY_EVENT,
  type WorkbenchActivityDetail,
} from '../../lib/telemetry';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';
import {
  buildCompanionRobot,
  type CompanionMood,
  type CompanionRigHandle,
} from './RobotModelFactory';

interface FloatingCompanion3DProps {
  config: CmsCompanionConfig;
  mood?: CompanionMood;
  chatOpen: boolean;
}

/**
 * Floating bottom-left 3D PBR AI companion balancing RocketScrollTop (bottom-right).
 * Automatically tucks away while the #top Hero Workbench (which displays the synced
 * desk copy) fills the viewport so two live 3D robots never render at once.
 */
export default function FloatingCompanion3D({
  config,
  mood = 'idle',
  chatOpen,
}: FloatingCompanion3DProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef<CompanionRigHandle | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const hoveredRef = useRef(false);
  const moodRef = useRef<CompanionMood>(mood);
  const excitedRef = useRef(0);

  const [hovered, setHovered] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);
  const [mobileArcadeActive, setMobileArcadeActive] = useState(false);
  const [pillDismissed, setPillDismissed] = useState(false);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  // Hide floating companion while the #top Hero Workbench is occupying most of the screen
  useEffect(() => {
    const check = () => {
      const heroEl = document.getElementById('top');
      if (!heroEl) {
        setHeroVisible(false);
        return;
      }
      const rect = heroEl.getBoundingClientRect();
      setHeroVisible(rect.bottom > window.innerHeight * 0.45);
    };
    const rafId = window.requestAnimationFrame(check);
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);

  useEffect(() => {
    const onWorkbench = (event: Event) => {
      const detail = (event as CustomEvent<WorkbenchActivityDetail>).detail;
      setMobileArcadeActive(Boolean(detail?.playing && detail?.mobile));
    };
    const onOpen = () => {
      excitedRef.current = 0.85;
    };
    window.addEventListener(WORKBENCH_ACTIVITY_EVENT, onWorkbench);
    window.addEventListener(COMPANION_OPEN_CHAT_EVENT, onOpen);
    return () => {
      window.removeEventListener(WORKBENCH_ACTIVITY_EVENT, onWorkbench);
      window.removeEventListener(COMPANION_OPEN_CHAT_EVENT, onOpen);
    };
  }, []);

  // Track subtle global pointer for empathetic eye gaze
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerRef.current.y = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const shouldRender =
    config.enabled &&
    config.showFloatingWidget &&
    (!heroVisible || chatOpen) &&
    !mobileArcadeActive;

  // Mount Three.js floating companion canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !config.enabled || !config.showFloatingWidget || webglFailed) {
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(92, 108, false);

    const scene = new THREE.Scene();
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      pmrem.dispose();
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.85;
    } catch {
      envRT = null;
    }

    const camera = new THREE.PerspectiveCamera(34, 92 / 108, 0.1, 10);
    camera.position.set(0, 0.3, 1.38);
    camera.lookAt(0, 0.24, 0);

    scene.add(new THREE.HemisphereLight('#FFFFFF', '#3F3F46', 1.3));
    const key = new THREE.DirectionalLight('#FFFBF2', 2.2);
    key.position.set(2.2, 3.0, 2.8);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#CBD5E1', 1.45);
    rim.position.set(-2.4, 1.8, -1.8);
    scene.add(rim);

    const rig = buildCompanionRobot(config.modelId, config.colors, {
      enableShadows: false,
      customGlbUrl: config.customGlbUrl,
    });
    rig.group.scale.setScalar(1.02);
    scene.add(rig.group);
    rigRef.current = rig;

    let rafId: number | null = null;
    let lastTime = performance.now();

    const drawStatic = () => {
      rig.update(0.016, {
        pointerX: 0,
        pointerY: 0,
        hovered: hoveredRef.current,
        mood: moodRef.current,
      });
      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      rafId = null;
      if (document.hidden || !shouldRender) return;
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;
      if (excitedRef.current > 0) {
        excitedRef.current = Math.max(0, excitedRef.current - dt);
      }
      rig.update(dt, {
        pointerX: pointerRef.current.x,
        pointerY: pointerRef.current.y,
        hovered: hoveredRef.current,
        mood: moodRef.current,
        excitedTimer: excitedRef.current,
      });
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    drawStatic();
    if (!prefersReducedMotion && shouldRender) {
      rafId = requestAnimationFrame(tick);
    }

    const onVisibility = () => {
      if (!document.hidden && !prefersReducedMotion && shouldRender && rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      } else if (document.hidden && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId !== null) cancelAnimationFrame(rafId);
      rig.dispose();
      rigRef.current = null;
      envRT?.dispose();
      renderer.dispose();
    };
  }, [
    config.enabled,
    config.showFloatingWidget,
    config.modelId,
    config.customGlbUrl,
    config.colors,
    prefersReducedMotion,
    shouldRender,
    webglFailed,
  ]);

  if (!config.enabled || !config.showFloatingWidget) {
    return null;
  }

  return (
    <div
      data-testid="floating-companion-widget"
      aria-hidden={!shouldRender}
      className={`fixed left-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex items-end gap-2 transition-all duration-300 sm:left-5 sm:bottom-5 ${
        shouldRender
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-6 opacity-0'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          excitedRef.current = 0.85;
          dispatchOpenCompanionChat();
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        tabIndex={shouldRender ? 0 : -1}
        aria-label={`Chat with ${config.botName}`}
        title={`Ask ${config.botName} anything`}
        data-testid="floating-companion-trigger"
        className="group relative flex h-[92px] w-[76px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--av-accent)] sm:h-[108px] sm:w-[92px]"
      >
        {webglFailed ? (
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--av-border)] bg-[var(--av-surface)] text-[var(--av-ink)] shadow-lg">
            <Bot className="h-6 w-6" strokeWidth={1.6} />
          </span>
        ) : (
          <canvas
            ref={canvasRef}
            width={92}
            height={108}
            aria-hidden="true"
            className="block h-full w-full bg-transparent drop-shadow-[0_10px_20px_rgba(0,0,0,0.28)]"
          />
        )}
      </button>

      {!chatOpen && !pillDismissed && shouldRender ? (
        <div className="mb-3 hidden items-center gap-1.5 rounded-full border border-[var(--av-border)] bg-[var(--av-surface)]/95 px-3 py-1.5 shadow-sm backdrop-blur-sm sm:flex">
          <button
            type="button"
            onClick={() => dispatchOpenCompanionChat()}
            className="cursor-pointer font-mono text-[11px] font-medium text-[var(--av-ink)] transition-opacity hover:opacity-80"
          >
            Ask {config.botName}
          </button>
          <button
            type="button"
            onClick={() => setPillDismissed(true)}
            aria-label="Hide greeting bubble"
            className="cursor-pointer text-[var(--av-muted)] hover:text-[var(--av-ink)]"
          >
            <X className="h-3 w-3" strokeWidth={1.8} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
