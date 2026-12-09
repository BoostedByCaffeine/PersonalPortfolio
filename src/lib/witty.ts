export const KONAMI_SEQUENCE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'KeyB',
  'KeyA',
] as const;

export const KONAMI_BURST_EVENT = 'av-konami-burst';

/**
 * Pure sliding-window Konami sequence matcher.
 * Properly handles repeated/overlapping prefixes (e.g. ↑ ↑ ↑ ↓ ...).
 */
export function advanceKonamiBuffer(
  buffer: readonly string[],
  code: string,
): { nextBuffer: string[]; matched: boolean } {
  const combined = [...buffer, code].slice(-KONAMI_SEQUENCE.length);

  // Check for full match
  if (
    combined.length === KONAMI_SEQUENCE.length &&
    KONAMI_SEQUENCE.every((expected, idx) => combined[idx] === expected)
  ) {
    return { nextBuffer: [], matched: true };
  }

  // Keep the longest suffix of `combined` that is a valid prefix of KONAMI_SEQUENCE
  for (let start = 0; start < combined.length; start++) {
    const suffix = combined.slice(start);
    const isPrefix = suffix.every(
      (token, idx) => token === KONAMI_SEQUENCE[idx],
    );
    if (isPrefix) {
      return { nextBuffer: suffix, matched: false };
    }
  }

  return { nextBuffer: [], matched: false };
}

/**
 * Maps raw scroll velocity (px/s) to a subtle, physically grounded skewY angle (degrees),
 * clamped tightly so typography stays legible even during fast trackpad flicks.
 */
export function clampVelocitySkew(
  velocityPxPerSec: number,
  maxDeg = 2.1,
): number {
  if (!Number.isFinite(velocityPxPerSec) || maxDeg <= 0) return 0;
  const scaled = velocityPxPerSec * 0.00085;
  return Math.max(-maxDeg, Math.min(maxDeg, scaled));
}

export const AWAY_TAB_TITLES: readonly string[] = [
  'Psst, the CRT is still warm · Anton Valois',
  'Still compiling pixels... · Anton Valois',
  'Usagi is guarding the desk · Anton Valois',
];

export function getAwayTabTitle(switchCount: number): string {
  const idx = Math.abs(Math.floor(switchCount)) % AWAY_TAB_TITLES.length;
  return AWAY_TAB_TITLES[idx];
}

const COPY_EMAIL_QUIPS: readonly string[] = [
  'Copied — say hi',
  'Copied again (eager)',
  'Triple copied · inbox ready',
  'Clipboard officially secured',
  'Okay, now actually send it',
];

export function getCopyEmailQuip(copyCount: number): string {
  if (copyCount <= 0) return 'Copy Email';
  const idx = Math.min(copyCount - 1, COPY_EMAIL_QUIPS.length - 1);
  return COPY_EMAIL_QUIPS[idx];
}

export interface ColophonStampState {
  label: string;
  milestone: boolean;
}

export function getColophonStampQuip(
  clickCount: number,
): ColophonStampState | null {
  if (clickCount <= 0) return null;
  if (clickCount === 1) {
    return { label: 'Verified human-built', milestone: false };
  }
  if (clickCount === 2) {
    return { label: 'Double-checked the pixels', milestone: false };
  }
  if (clickCount < 5) {
    return { label: `Still clicking? (${clickCount}x)`, milestone: false };
  }
  if (clickCount < 8) {
    return { label: `QA persistence unlocked (${clickCount}x)`, milestone: true };
  }
  if (clickCount < 12) {
    return { label: `Certified button stress-tester (${clickCount}x)`, milestone: true };
  }
  return { label: `Okay, hire me already (${clickCount}x)`, milestone: true };
}

export const SKILL_QUIPS: Readonly<Record<string, string>> = {
  html: 'Semantic tags, zero div-soup',
  css: 'Can center a div blindfolded',
  javascript: 'typeof NaN === "number" survivor',
  bootstrap: 'Grid nostalgia with discipline',
  tailwind: 'Utility classes at lightspeed',
  figma: 'Auto-layout evangelist',
  uiux: 'Restraint beats decoration',
  nextjs: 'App Router & static export tamer',
  threejs: 'Yes, there is a CRT upstairs',
  webgl2: 'Shaders & WebGPU exploration before morning coffee',
  phpmysql: 'Transactions over chaos',
  supabase: 'Postgres, RLS & atomic RPCs without backend bloat',
  'tool-figma': 'Component systems & interactive Smart Animate flows',
  'tool-google-ai-studio': 'Rapid agentic prototyping & 3D scene iteration',
  'tool-antigravity': 'Multi-file agentic orchestration & QA verification',
  'tool-vscode': 'Schema inspection, diffs & final hands-on review',
  'tool-vercel': 'Push to main, live at the edge in seconds',
  'tool-hostinger': 'Production web hosting & live client domains',
};

export const CERTIFICATE_QUIPS: Readonly<Record<string, string>> = {
  'dict-upskilling-data-privacy-2025': '4 hours of privacy law, zero snoozing',
  'dict-figma-101-part-2-2024': 'Components nested responsibly',
  'dict-figma-101-part-1-2024': 'Where the auto-layout arc began',
};
