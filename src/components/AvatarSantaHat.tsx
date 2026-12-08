'use client';

import { useId } from 'react';
import { motion } from 'motion/react';
import { useChristmasTheme } from '../lib/seasonal';
import { EDITORIAL_EASE } from './EditorialReveal';

interface AvatarSantaHatProps {
  isWacky: boolean;
  prefersReducedMotion: boolean;
}

/**
 * Editorial muted-crimson Santa hat aligned to the exact 0..1000 coordinate
 * grid of Anton's 3D portrait (`InteractiveAvatarPortrait`). Sits cleanly
 * across the crown of the hair so eyebrows and cursor-tracking irises remain
 * 100% unobstructed, and unmounts completely when Christmas Mode is off.
 */
export default function AvatarSantaHat({
  isWacky,
  prefersReducedMotion,
}: AvatarSantaHatProps) {
  const { isChristmasEnabled } = useChristmasTheme();
  const uid = useId().replace(/:/g, '');

  if (!isChristmasEnabled) {
    return null;
  }

  const crimsonGradId = `santa-crimson-${uid}`;
  const foldGradId = `santa-fold-${uid}`;
  const furGradId = `santa-fur-${uid}`;
  const pomGradId = `santa-pom-${uid}`;
  const shadowGradId = `santa-shadow-${uid}`;

  return (
    <motion.svg
      viewBox="0 0 1000 1000"
      aria-hidden="true"
      data-testid="avatar-santa-hat"
      initial={false}
      animate={
        prefersReducedMotion
          ? undefined
          : isWacky
            ? { y: [0, -10, 0], rotate: [0, -4.5, 1.5, 0] }
            : { y: 0, rotate: 0 }
      }
      transition={{
        duration: 0.42,
        ease: EDITORIAL_EASE,
      }}
      style={{ transformOrigin: '50% 22.5%' }}
      className="pointer-events-none absolute inset-0 z-20 h-full w-full select-none"
    >
      <defs>
        {/* User-confirmed muted editorial crimson fabric */}
        <linearGradient id={crimsonGradId} x1="20%" y1="10%" x2="88%" y2="85%">
          <stop offset="0%" stopColor="#B91C1C" />
          <stop offset="56%" stopColor="#991B1B" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>

        {/* Deeper crimson fold shading for sculptural 3D low-poly depth */}
        <linearGradient id={foldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7F1D1D" />
          <stop offset="100%" stopColor="#5C1313" />
        </linearGradient>

        {/* Crisp off-white plush trim */}
        <linearGradient id={furGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#F4F4F5" />
          <stop offset="100%" stopColor="#E4E4E7" />
        </linearGradient>

        {/* Soft spherical pom-pom shading */}
        <radialGradient id={pomGradId} cx="36%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="62%" stopColor="#F4F4F5" />
          <stop offset="100%" stopColor="#D4D4D8" />
        </radialGradient>

        {/* Subtle contact shadow where brim rests on Anton's hair */}
        <linearGradient id={shadowGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(9, 9, 11, 0.34)" />
          <stop offset="100%" stopColor="rgba(9, 9, 11, 0)" />
        </linearGradient>
      </defs>

      <g transform="translate(0, 14)">
        {/* Soft cast shadow along the hair beneath the fur brim */}
        <path
          d="M 294 218 Q 500 184 704 220 Q 702 246 672 252 Q 500 222 324 252 Q 296 244 294 218 Z"
          fill={`url(#${shadowGradId})`}
        />

        {/* Drooping tail segment behind the main crimson cone */}
        <path
          d="M 556 54 C 654 58, 738 112, 764 202 L 710 210 C 686 154, 646 124, 578 122 Z"
          fill={`url(#${foldGradId})`}
        />

        {/* Main sculpted muted-crimson cone sitting cleanly over the hair crown */}
        <path
          d="M 316 196 C 344 102, 424 38, 526 36 C 618 34, 686 94, 718 184 L 680 198 C 600 168, 412 168, 316 196 Z"
          fill={`url(#${crimsonGradId})`}
        />

        {/* Crisp faceted highlight ridge echoing Anton's low-poly 3D aesthetic */}
        <path
          d="M 358 176 C 386 106, 444 58, 522 50 C 482 78, 448 124, 428 174 Z"
          fill="#DC2626"
          fillOpacity="0.24"
        />

        {/* Fold crease shadow where the peak bends rightward */}
        <path
          d="M 544 46 C 596 66, 636 112, 654 176 L 690 184 C 668 110, 616 58, 544 46 Z"
          fill="#450A0A"
          fillOpacity="0.22"
        />

        {/* Crisp off-white drooping pom-pom */}
        <circle
          cx="748"
          cy="218"
          r="41"
          fill={`url(#${pomGradId})`}
          stroke="rgba(24, 24, 27, 0.22)"
          strokeWidth="2.6"
        />

        {/* Sculpted off-white plush fur brim curved snugly around the upper hair */}
        <path
          d="M 288 208 C 282 184, 304 166, 336 164 C 446 144, 558 144, 666 164 C 698 168, 718 186, 712 210 C 706 232, 682 238, 650 232 C 550 212, 450 212, 348 232 C 316 238, 294 230, 288 208 Z"
          fill={`url(#${furGradId})`}
          stroke="rgba(24, 24, 27, 0.22)"
          strokeWidth="2.6"
        />

        {/* Subtle inner brim highlight for clean tactile volume */}
        <path
          d="M 326 177 C 440 158, 560 158, 672 177"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.85"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
    </motion.svg>
  );
}
