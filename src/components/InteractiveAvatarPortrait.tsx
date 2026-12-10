'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { PROFILE } from '../data/profile';
import {
  AVATAR_WACKY_DURATION_MS,
  computeEyeGazeOffset,
  computeHeadTilt,
  getNextBlinkDelayMs,
} from '../lib/avatarRig';
import type { CmsAvatarConfig } from '../lib/cmsTypes';
import { isExternalHttpUrl } from '../lib/cmsValidation';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import AvatarSantaHat from './AvatarSantaHat';
import { EDITORIAL_EASE } from './EditorialReveal';

/**
 * Exact sclera clip paths measured directly from the 2048x2048 supplied no-eyes
 * portraits (normalized to a 0..1000 SVG viewBox) so matte-black irises and
 * skin-matched blinking eyelids never bleed over lashes or face shading.
 */
const LEFT_SCLERA_PATH =
  'M 370 443 Q 387 424 416 416 Q 444 416 462 443 Q 445 462 418 465 Q 388 463 370 446 Z';

const RIGHT_SCLERA_PATH =
  'M 536 446 Q 555 418 583 416 Q 611 419 629 442 Q 613 462 583 465 Q 553 462 536 448 Z';

const WACKY_RIGHT_SCLERA_PATH =
  'M 541 447 Q 557 419 583 416 Q 609 418 625 439 Q 609 461 583 463 Q 556 462 541 450 Z';

// Neutral resting iris centers & radius measured directly from original anton3d portrait
const LEFT_IRIS_REST = { cx: 419, cy: 439, r: 25.5 };
const RIGHT_IRIS_REST = { cx: 580, cy: 439, r: 25.5 };
const WACKY_RIGHT_IRIS_REST = { cx: 581, cy: 438, r: 25.5 };

export interface InteractiveAvatarPortraitProps {
  avatar?: CmsAvatarConfig;
  fullName?: string;
  portraitAlt?: string;
  portraitNoEyesSrc?: string;
  portraitWackyNoEyesSrc?: string;
}

export default function InteractiveAvatarPortrait({
  avatar,
  fullName = PROFILE.fullName,
  portraitAlt = PROFILE.portraitAlt,
  portraitNoEyesSrc = PROFILE.portraitNoEyesSrc,
  portraitWackyNoEyesSrc = PROFILE.portraitWackyNoEyesSrc,
}: InteractiveAvatarPortraitProps = {}) {
  const prefersReducedMotion = useSafeReducedMotion();
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const wackyTimerRef = useRef<number | null>(null);
  const blinkTimersRef = useRef<number[]>([]);

  const isCustomPhotoMode = Boolean(
    avatar?.mode === 'custom_photo' && avatar.customAvatarUrl,
  );

  const [isWacky, setIsWacky] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);

  // Spring-damped gaze offsets (in 0..1000 SVG viewBox units)
  const rawGazeX = useMotionValue(0);
  const rawGazeY = useMotionValue(0);
  const gazeX = useSpring(rawGazeX, { stiffness: 260, damping: 26, mass: 0.28 });
  const gazeY = useSpring(rawGazeY, { stiffness: 260, damping: 26, mass: 0.28 });

  // Subtle 3D head/card tilt springs
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 190, damping: 24, mass: 0.45 });
  const rotateY = useSpring(rawRotateY, { stiffness: 190, damping: 24, mass: 0.45 });

  // Global viewport pointer tracking so eyeballs follow cursor smoothly everywhere
  useEffect(() => {
    if (prefersReducedMotion || isCustomPhotoMode) {
      rawGazeX.set(0);
      rawGazeY.set(0);
      return;
    }

    const handleGlobalPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const rect = cardRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;

      // Anchor gaze origin right at the face's eye line (~44% down the 1:1 portrait)
      const eyeOriginX = rect.left + rect.width * 0.5;
      const eyeOriginY = rect.top + rect.height * 0.44;
      const { dx, dy } = computeEyeGazeOffset(
        event.clientX,
        event.clientY,
        eyeOriginX,
        eyeOriginY,
        Math.max(240, rect.width * 1.15),
      );
      rawGazeX.set(dx);
      rawGazeY.set(dy);
    };

    const handlePointerLeaveWindow = () => {
      rawGazeX.set(0);
      rawGazeY.set(0);
      rawRotateX.set(0);
      rawRotateY.set(0);
    };

    window.addEventListener('pointermove', handleGlobalPointerMove, {
      passive: true,
    });
    document.addEventListener('mouseleave', handlePointerLeaveWindow);
    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      document.removeEventListener('mouseleave', handlePointerLeaveWindow);
    };
  }, [prefersReducedMotion, isCustomPhotoMode, rawGazeX, rawGazeY, rawRotateX, rawRotateY]);

  // Organic auto-blink loop (natural 3.1s-6.4s cadence with occasional double-blink)
  useEffect(() => {
    if (prefersReducedMotion || isCustomPhotoMode) return;

    let cancelled = false;
    const clearAll = () => {
      for (const id of blinkTimersRef.current) {
        window.clearTimeout(id);
      }
      blinkTimersRef.current = [];
    };

    const scheduleNext = () => {
      if (cancelled) return;
      const delay = getNextBlinkDelayMs(Math.random());
      const t1 = window.setTimeout(() => {
        if (cancelled) return;
        setIsBlinking(true);

        const t2 = window.setTimeout(() => {
          if (cancelled) return;
          setIsBlinking(false);

          // 22% chance of an authentic quick double-blink
          if (Math.random() < 0.22) {
            const t3 = window.setTimeout(() => {
              if (cancelled) return;
              setIsBlinking(true);
              const t4 = window.setTimeout(() => {
                if (cancelled) return;
                setIsBlinking(false);
                scheduleNext();
              }, 115);
              blinkTimersRef.current.push(t4);
            }, 135);
            blinkTimersRef.current.push(t3);
          } else {
            scheduleNext();
          }
        }, 125);
        blinkTimersRef.current.push(t2);
      }, delay);
      blinkTimersRef.current.push(t1);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      clearAll();
    };
  }, [prefersReducedMotion, isCustomPhotoMode]);

  // Clean up wacky timer on unmount
  useEffect(() => {
    return () => {
      if (wackyTimerRef.current !== null) {
        window.clearTimeout(wackyTimerRef.current);
      }
    };
  }, []);

  const handleCardPointerMove = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (prefersReducedMotion || event.pointerType !== 'mouse') return;
      const rect = cardRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;

      const normX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const normY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      const { rotateX: rx, rotateY: ry } = computeHeadTilt(normX, normY);
      rawRotateX.set(rx);
      rawRotateY.set(ry);
    },
    [prefersReducedMotion, rawRotateX, rawRotateY],
  );

  const handleCardPointerLeave = useCallback(() => {
    rawRotateX.set(0);
    rawRotateY.set(0);
  }, [rawRotateX, rawRotateY]);

  const handleTriggerWacky = useCallback(() => {
    setIsWacky(true);
    setIsBlinking(false);
    if (wackyTimerRef.current !== null) {
      window.clearTimeout(wackyTimerRef.current);
    }
    wackyTimerRef.current = window.setTimeout(() => {
      setIsWacky(false);
      wackyTimerRef.current = null;
    }, AVATAR_WACKY_DURATION_MS);
  }, []);

  const blinkActive = isBlinking && !isWacky;

  if (isCustomPhotoMode && avatar?.customAvatarUrl) {
    const customUrl = avatar.customAvatarUrl;
    return (
      <div
        data-testid="custom-avatar-portrait"
        className="relative block aspect-square w-full overflow-hidden border border-[#E4E4E7] bg-[#F4F4F5] transition-colors duration-150 dark:border-[#27272A] dark:bg-[radial-gradient(circle_at_50%_38%,#1D1D22_0%,#141417_58%,#0F0F11_100%)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)]"
      >
        {isExternalHttpUrl(customUrl) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={customUrl}
            alt={`Portrait of ${fullName}`}
            width={1024}
            height={1024}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full select-none object-cover object-top"
          />
        ) : (
          <Image
            src={customUrl}
            alt={`Portrait of ${fullName}`}
            width={1024}
            height={1024}
            sizes="(max-width: 1024px) 100vw, 332px"
            referrerPolicy="no-referrer"
            priority
            className="h-full w-full select-none object-cover object-top"
          />
        )}

        {avatar.showSantaHatOnCustomPhoto ? (
          <AvatarSantaHat
            isWacky={false}
            prefersReducedMotion={prefersReducedMotion}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div style={{ perspective: 900 }}>
      <motion.button
        ref={cardRef}
        type="button"
        onClick={handleTriggerWacky}
        onPointerMove={handleCardPointerMove}
        onPointerLeave={handleCardPointerLeave}
        aria-label={`Interactive 3D avatar portrait of ${fullName} — click for a quick surprise expression`}
        aria-pressed={isWacky}
        data-testid="interactive-avatar-portrait"
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
        animate={
          prefersReducedMotion
            ? undefined
            : isWacky
              ? { scale: [1, 1.022, 1] }
              : { scale: 1 }
        }
        transition={{
          duration: 0.24,
          ease: EDITORIAL_EASE,
        }}
        className="group relative block aspect-square w-full cursor-pointer overflow-hidden border border-[#E4E4E7] bg-[#F4F4F5] text-left transition-colors duration-150 hover:border-[#09090B] dark:border-[#27272A] dark:bg-[radial-gradient(circle_at_50%_38%,#1D1D22_0%,#141417_58%,#0F0F11_100%)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
      >
        {/* Base Layer 1: Neutral No-Eyes Portrait (transparent WebP, preloaded, instant swap) */}
        <Image
          src={portraitNoEyesSrc}
          alt={portraitAlt}
          width={1024}
          height={1024}
          sizes="(max-width: 1024px) 100vw, 332px"
          referrerPolicy="no-referrer"
          priority
          className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-top dark:drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)] ${
            isWacky ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {/* Base Layer 2: Wacky Peace-Sign No-Eyes Portrait (transparent WebP, preloaded for zero-flicker flash) */}
        <Image
          src={portraitWackyNoEyesSrc}
          alt=""
          aria-hidden="true"
          width={1024}
          height={1024}
          sizes="(max-width: 1024px) 100vw, 332px"
          referrerPolicy="no-referrer"
          priority
          className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-top dark:drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)] ${
            isWacky ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Synchronized 1:1 SVG Eye Rig: identical matte-black irises + socket-clipped auto-blink lids */}
        <svg
          viewBox="0 0 1000 1000"
          aria-hidden="true"
          data-testid="avatar-eye-rig"
          className="pointer-events-none absolute inset-0 h-full w-full select-none"
        >
          <defs>
            <clipPath id="avatar-left-sclera">
              <path d={LEFT_SCLERA_PATH} />
            </clipPath>
            <clipPath id="avatar-right-sclera">
              <path d={RIGHT_SCLERA_PATH} />
            </clipPath>
            <clipPath id="avatar-wacky-right-sclera">
              <path d={WACKY_RIGHT_SCLERA_PATH} />
            </clipPath>

            <linearGradient id="avatar-lid-skin-left" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D38151" />
              <stop offset="100%" stopColor="#C46B3E" />
            </linearGradient>
            <linearGradient id="avatar-lid-skin-right" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D48352" />
              <stop offset="100%" stopColor="#C77042" />
            </linearGradient>
          </defs>

          {/* Neutral state: Both cursor-tracking eyeballs + synchronized auto-blink eyelids */}
          {!isWacky && (
            <>
              {/* Viewer's Left Eye */}
              <g clipPath="url(#avatar-left-sclera)">
                <motion.g style={{ x: gazeX, y: gazeY }}>
                  <circle
                    cx={LEFT_IRIS_REST.cx}
                    cy={LEFT_IRIS_REST.cy}
                    r={LEFT_IRIS_REST.r}
                    fill="#0E0B09"
                  />
                </motion.g>
                {/* Upper blinking eyelid with crisp lash line */}
                <motion.g
                  initial={false}
                  animate={{ y: blinkActive ? 0 : -56 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.095,
                    ease: [0.4, 0, 0.2, 1],
                  }}
                >
                  <rect
                    x="362"
                    y="412"
                    width="108"
                    height="56"
                    fill="url(#avatar-lid-skin-left)"
                  />
                  <path
                    d="M 368 463 Q 416 471 464 463"
                    fill="none"
                    stroke="#0D0B08"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                </motion.g>
              </g>

              {/* Viewer's Right Eye */}
              <g clipPath="url(#avatar-right-sclera)">
                <motion.g style={{ x: gazeX, y: gazeY }}>
                  <circle
                    cx={RIGHT_IRIS_REST.cx}
                    cy={RIGHT_IRIS_REST.cy}
                    r={RIGHT_IRIS_REST.r}
                    fill="#0D0B08"
                  />
                </motion.g>
                {/* Upper blinking eyelid with crisp lash line */}
                <motion.g
                  initial={false}
                  animate={{ y: blinkActive ? 0 : -56 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.095,
                    ease: [0.4, 0, 0.2, 1],
                  }}
                >
                  <rect
                    x="530"
                    y="412"
                    width="108"
                    height="56"
                    fill="url(#avatar-lid-skin-right)"
                  />
                  <path
                    d="M 534 463 Q 582 471 632 463"
                    fill="none"
                    stroke="#0D0B08"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                </motion.g>
              </g>
            </>
          )}

          {/* Wacky state (0.75s): Left eye winks naturally in art, open right eye keeps tracking cursor */}
          {isWacky && (
            <g clipPath="url(#avatar-wacky-right-sclera)">
              <motion.g style={{ x: gazeX, y: gazeY }}>
                <circle
                  cx={WACKY_RIGHT_IRIS_REST.cx}
                  cy={WACKY_RIGHT_IRIS_REST.cy}
                  r={WACKY_RIGHT_IRIS_REST.r}
                  fill="#0D0B08"
                />
              </motion.g>
            </g>
          )}
        </svg>

        {/* Seasonal muted-crimson Santa hat (unmounts completely outside Dec 1 – Jan 6 or when toggled off) */}
        <AvatarSantaHat
          isWacky={isWacky}
          prefersReducedMotion={prefersReducedMotion}
        />
      </motion.button>
    </div>
  );
}
