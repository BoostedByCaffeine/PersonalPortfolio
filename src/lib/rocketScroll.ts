export const SHOW_SCROLL_THRESHOLD = 400;
export const ROCKET_IGNITION_MS = 220;
export const ROCKET_LAUNCH_MS = 730;
export const ROCKET_TOTAL_LIFTOFF_MS = ROCKET_IGNITION_MS + ROCKET_LAUNCH_MS;
export const ROCKET_MAX_TRIANGLE_BUDGET = 350;

export type RocketLaunchPhase = 'idle' | 'igniting' | 'launching';
export type RocketLaunchEvent =
  | 'launch'
  | 'ignition-complete'
  | 'launch-complete'
  | 'reset';

/**
 * Pure visibility predicate for the live 3D rocket back-to-top control.
 * Keeps the rocket mounted while an active liftoff animation is playing
 * even as scrollY drops below the show threshold, while still hiding immediately
 * whenever a dialog modal is open.
 */
export function shouldShowRocketButton(
  scrollY: number,
  modalOpen: boolean,
  phase: RocketLaunchPhase,
): boolean {
  if (modalOpen) return false;
  if (phase !== 'idle') return true;
  return Number.isFinite(scrollY) && scrollY > SHOW_SCROLL_THRESHOLD;
}

/**
 * Deterministic finite state transition for the rocket back-to-top button.
 * Respects `prefers-reduced-motion` by keeping phase strictly `'idle'`.
 */
export function getNextRocketPhase(
  current: RocketLaunchPhase,
  event: RocketLaunchEvent,
  prefersReducedMotion: boolean,
): RocketLaunchPhase {
  if (prefersReducedMotion || event === 'reset') {
    return 'idle';
  }

  switch (event) {
    case 'launch':
      return current === 'idle' ? 'igniting' : current;
    case 'ignition-complete':
      return current === 'igniting' ? 'launching' : current;
    case 'launch-complete':
      return 'idle';
    default:
      return current;
  }
}
