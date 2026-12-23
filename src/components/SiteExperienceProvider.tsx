'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_SITE_CONTROLS_CONFIG,
  type CmsSiteControlsConfig,
} from '../lib/siteControls';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import { AudioSynth } from './hero-workbench/engine/AudioSynth';

const UI_SOUND_MUTED_KEY = 'av-ui-sound-muted';

interface SiteExperienceContextValue {
  siteControls: CmsSiteControlsConfig;
  effectiveRecruiterClean: boolean;
  mobileLite: boolean;
  uiAudioMuted: boolean;
  toggleUiAudioMuted: () => void;
  playUiCue: (kind?: 'click' | 'hover' | 'toggle') => void;
}

const DEFAULT_VALUE: SiteExperienceContextValue = {
  siteControls: DEFAULT_SITE_CONTROLS_CONFIG,
  effectiveRecruiterClean: false,
  mobileLite: false,
  uiAudioMuted: true,
  toggleUiAudioMuted: () => {},
  playUiCue: () => {},
};

const SiteExperienceContext =
  createContext<SiteExperienceContextValue>(DEFAULT_VALUE);

function CadCrosshairOverlay({ enabled }: { enabled: boolean }) {
  const [pos, setPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  useEffect(() => {
    if (!enabled) return;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      setPos({
        x: Math.round(event.clientX),
        y: Math.round(event.clientY),
        visible: true,
      });
    };
    const onLeave = () => setPos((p) => ({ ...p, visible: false }));
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled]);

  if (!enabled || !pos.visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] hidden md:block"
    >
      <div
        style={{ transform: `translateY(${pos.y}px)` }}
        className="absolute inset-x-0 top-0 h-px bg-[#09090B]/10 dark:bg-white/10"
      />
      <div
        style={{ transform: `translateX(${pos.x}px)` }}
        className="absolute inset-y-0 left-0 w-px bg-[#09090B]/10 dark:bg-white/10"
      />
      <div
        style={{
          transform: `translate3d(${Math.min(pos.x + 12, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 96)}px, ${pos.y + 12}px, 0)`,
        }}
        className="absolute top-0 left-0 rounded-[2px] border border-[var(--av-border)] bg-[var(--av-surface)]/88 px-1.5 py-0.5 font-mono text-[9px] tabular-nums text-[var(--av-muted)]"
      >
        X:{pos.x} Y:{pos.y}
      </div>
    </div>
  );
}

export function SiteExperienceProvider({
  siteControls,
  children,
}: {
  siteControls: CmsSiteControlsConfig;
  children: ReactNode;
}) {
  const prefersReducedMotion = useSafeReducedMotion();
  const [urlCleanOverride, setUrlCleanOverride] = useState(false);
  const [mobileLite, setMobileLite] = useState(false);
  const [uiAudioMuted, setUiAudioMuted] = useState(true);
  const audioRef = useRef<AudioSynth | null>(null);

  // Read ?mode=clean strictly on the client so static export stays pure
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      setUrlCleanOverride(params.get('mode') === 'clean');
    } catch {
      setUrlCleanOverride(false);
    }

    try {
      const stored = window.localStorage.getItem(UI_SOUND_MUTED_KEY);
      if (stored === '0') setUiAudioMuted(false);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Detect mobile / low-memory devices for automatic throttling
  useEffect(() => {
    const update = () => {
      if (!siteControls.motion.mobileLiteAutoThrottle) {
        setMobileLite(false);
        return;
      }
      const narrow = window.innerWidth < 768;
      const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
      const lowMem = typeof mem === 'number' && mem <= 4;
      setMobileLite(narrow || lowMem);
    };
    update();
    window.addEventListener('resize', update, { passive: true });
    return () => window.removeEventListener('resize', update);
  }, [siteControls.motion.mobileLiteAutoThrottle]);

  const effectiveRecruiterClean =
    siteControls.microControls.recruiterCleanMode || urlCleanOverride;

  // Apply data attributes for CSS surface material, typography, scale & scroll physics
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.surfaceMaterial = siteControls.atmosphere.surfaceMaterial;
    root.dataset.typographyPair = siteControls.atmosphere.typographyPair;
    root.dataset.typeScale = siteControls.atmosphere.typeScale;
    root.dataset.scrollPhysics =
      prefersReducedMotion || effectiveRecruiterClean
        ? 'native'
        : siteControls.motion.scrollPhysics;
    root.dataset.recruiterClean = effectiveRecruiterClean ? 'true' : 'false';
  }, [
    effectiveRecruiterClean,
    prefersReducedMotion,
    siteControls.atmosphere.surfaceMaterial,
    siteControls.atmosphere.typeScale,
    siteControls.atmosphere.typographyPair,
    siteControls.motion.scrollPhysics,
  ]);

  // Procedural UI soundscape instance lifecycle
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new AudioSynth();
    }
    audioRef.current.setMuted(
      uiAudioMuted ||
        effectiveRecruiterClean ||
        siteControls.microControls.uiSoundscape === 'silent',
    );
  }, [
    effectiveRecruiterClean,
    siteControls.microControls.uiSoundscape,
    uiAudioMuted,
  ]);

  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  const toggleUiAudioMuted = useCallback(() => {
    setUiAudioMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(UI_SOUND_MUTED_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      if (!next && audioRef.current) {
        audioRef.current.setMuted(false);
        audioRef.current.playUiSound(
          siteControls.microControls.uiSoundscape === 'silent'
            ? 'mechanical'
            : siteControls.microControls.uiSoundscape,
          'toggle',
        );
      }
      return next;
    });
  }, [siteControls.microControls.uiSoundscape]);

  const playUiCue = useCallback(
    (kind: 'click' | 'hover' | 'toggle' = 'click') => {
      if (
        uiAudioMuted ||
        effectiveRecruiterClean ||
        siteControls.microControls.uiSoundscape === 'silent'
      ) {
        return;
      }
      audioRef.current?.playUiSound(
        siteControls.microControls.uiSoundscape,
        kind,
      );
    },
    [
      effectiveRecruiterClean,
      siteControls.microControls.uiSoundscape,
      uiAudioMuted,
    ],
  );

  // Global delegated click soundscape
  useEffect(() => {
    if (
      uiAudioMuted ||
      effectiveRecruiterClean ||
      siteControls.microControls.uiSoundscape === 'silent'
    ) {
      return;
    }
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('button, a, summary, [role="tab"]')) {
        audioRef.current?.playUiSound(
          siteControls.microControls.uiSoundscape,
          'click',
        );
      }
    };
    window.addEventListener('click', onClick, { passive: true });
    return () => window.removeEventListener('click', onClick);
  }, [
    effectiveRecruiterClean,
    siteControls.microControls.uiSoundscape,
    uiAudioMuted,
  ]);

  // Pointer physics: spotlight-border & card-tilt on card/article elements
  useEffect(() => {
    const mode = siteControls.microControls.pointerPhysics;
    if (
      prefersReducedMotion ||
      mobileLite ||
      effectiveRecruiterClean ||
      (mode !== 'spotlight-border' && mode !== 'card-tilt')
    ) {
      return;
    }

    let lastTilted: HTMLElement | null = null;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const target = event.target as HTMLElement | null;
      const card = target?.closest<HTMLElement>(
        '[data-studio-card], article, .av-surface-card',
      );
      if (!card) {
        if (lastTilted) {
          lastTilted.style.removeProperty('transform');
          lastTilted = null;
        }
        return;
      }
      const rect = card.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;

      if (mode === 'spotlight-border') {
        card.style.setProperty('--av-spot-x', `${Math.round(px)}px`);
        card.style.setProperty('--av-spot-y', `${Math.round(py)}px`);
        card.setAttribute('data-spotlight-active', 'true');
      } else if (mode === 'card-tilt') {
        if (lastTilted && lastTilted !== card) {
          lastTilted.style.removeProperty('transform');
        }
        const nx = (px / Math.max(rect.width, 1) - 0.5) * 2;
        const ny = (py / Math.max(rect.height, 1) - 0.5) * 2;
        card.style.transform = `perspective(900px) rotateX(${(-ny * 2.5).toFixed(2)}deg) rotateY(${(nx * 2.5).toFixed(2)}deg)`;
        card.style.transition = 'transform 120ms ease-out';
        lastTilted = card;
      }
    };
    const onOut = () => {
      if (lastTilted) {
        lastTilted.style.removeProperty('transform');
        lastTilted = null;
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onOut);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onOut);
      if (lastTilted) lastTilted.style.removeProperty('transform');
    };
  }, [
    effectiveRecruiterClean,
    mobileLite,
    prefersReducedMotion,
    siteControls.microControls.pointerPhysics,
  ]);

  // Smooth inertia scroll for desktop fine-pointer devices only
  useEffect(() => {
    if (
      siteControls.motion.scrollPhysics !== 'smooth-inertia' ||
      prefersReducedMotion ||
      mobileLite ||
      effectiveRecruiterClean
    ) {
      return;
    }

    let targetY = window.scrollY;
    let currentY = window.scrollY;
    let rafId: number | null = null;

    const step = () => {
      currentY += (targetY - currentY) * 0.14;
      if (Math.abs(targetY - currentY) < 0.6) {
        currentY = targetY;
        window.scrollTo({ top: currentY, behavior: 'auto' });
        rafId = null;
        return;
      }
      window.scrollTo({ top: currentY, behavior: 'auto' });
      rafId = window.requestAnimationFrame(step);
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || document.querySelector('[role="dialog"]')) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-native-scroll], textarea, select')) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      targetY = Math.max(0, Math.min(maxScroll, targetY + event.deltaY));
      if (rafId === null) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [
    effectiveRecruiterClean,
    mobileLite,
    prefersReducedMotion,
    siteControls.motion.scrollPhysics,
  ]);

  const showPostFx = !effectiveRecruiterClean && !mobileLite;
  const grainOpacity = showPostFx
    ? siteControls.atmosphere.filmGrainOpacity / 100
    : 0;
  const fullPageScanlines =
    showPostFx && siteControls.atmosphere.scanlineScope === 'full-page';
  const vignetteStrength = showPostFx
    ? siteControls.atmosphere.vignetteDepth / 100
    : 0;

  const value = useMemo<SiteExperienceContextValue>(
    () => ({
      siteControls,
      effectiveRecruiterClean,
      mobileLite,
      uiAudioMuted,
      toggleUiAudioMuted,
      playUiCue,
    }),
    [
      effectiveRecruiterClean,
      mobileLite,
      playUiCue,
      siteControls,
      toggleUiAudioMuted,
      uiAudioMuted,
    ],
  );

  return (
    <SiteExperienceContext.Provider value={value}>
      {children}
      <CadCrosshairOverlay
        enabled={
          !effectiveRecruiterClean &&
          !mobileLite &&
          !prefersReducedMotion &&
          siteControls.microControls.pointerPhysics === 'cad-crosshair'
        }
      />
      {grainOpacity > 0 ? (
        <div
          aria-hidden="true"
          style={{ opacity: grainOpacity }}
          className="av-film-grain-overlay pointer-events-none fixed inset-0 z-[44]"
        />
      ) : null}
      {fullPageScanlines ? (
        <div
          aria-hidden="true"
          className="av-scanline-overlay pointer-events-none fixed inset-0 z-[43]"
        />
      ) : null}
      {vignetteStrength > 0 ? (
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle at center, transparent 48%, rgba(0,0,0,${(vignetteStrength * 0.45).toFixed(3)}) 100%)`,
          }}
          className="pointer-events-none fixed inset-0 z-[42]"
        />
      ) : null}
    </SiteExperienceContext.Provider>
  );
}

export function useSiteExperience(): SiteExperienceContextValue {
  return useContext(SiteExperienceContext);
}
