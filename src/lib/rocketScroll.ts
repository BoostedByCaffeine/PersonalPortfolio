export const SHOW_SCROLL_THRESHOLD = 400;
export const SCROLL_RESET_TOP_THRESHOLD = 80;
export const ROCKET_IGNITION_MS = 160;
export const ROCKET_LAUNCH_MS = 680;
export const ROCKET_TOTAL_LIFTOFF_MS = ROCKET_IGNITION_MS + ROCKET_LAUNCH_MS;
export const ROCKET_MAX_TRIANGLE_BUDGET = 500;
export const ROCKET_ESTIMATED_TRIANGLES = 462;

export type RocketScrollState =
  | 'hidden'
  | 'visible'
  | 'igniting'
  | 'launching'
  | 'resetting';

export type RocketScrollEvent =
  | { type: 'scroll'; scrollY: number; modalOpen: boolean }
  | { type: 'click' }
  | { type: 'ignition-complete' }
  | { type: 'launch-complete' }
  | { type: 'reset-committed'; scrollY: number; modalOpen: boolean };

export interface RocketWrapperPresentation {
  visibility: 'visible' | 'hidden';
  opacity: number;
  pointerEvents: 'auto' | 'none';
  transform: string;
  transition: string;
  shouldRenderLoop: boolean;
}

/**
 * Deterministic 5-state lifecycle for the 3D capsule rocket back-to-top button:
 * 'hidden' -> 'visible' -> 'igniting' -> 'launching' -> 'resetting' -> 'hidden'.
 * Prevents any downward rebound or falling silhouette after liftoff.
 */
export function transitionRocketState(
  current: RocketScrollState,
  event: RocketScrollEvent,
  prefersReducedMotion: boolean,
): RocketScrollState {
  switch (event.type) {
    case 'scroll': {
      const aboveReveal =
        !event.modalOpen &&
        Number.isFinite(event.scrollY) &&
        event.scrollY > SHOW_SCROLL_THRESHOLD;

      if (event.modalOpen) {
        if (current === 'igniting' || current === 'launching') {
          return 'resetting';
        }
        return 'hidden';
      }

      if (current === 'hidden') {
        return aboveReveal ? 'visible' : 'hidden';
      }
      if (current === 'visible') {
        return aboveReveal ? 'visible' : 'hidden';
      }
      // Never abort an active launch/reset mid-flight on passive scroll updates
      return current;
    }

    case 'click': {
      if (current !== 'visible') return current;
      if (prefersReducedMotion) return 'hidden';
      return 'igniting';
    }

    case 'ignition-complete': {
      if (prefersReducedMotion) return 'resetting';
      return current === 'igniting' ? 'launching' : current;
    }

    case 'launch-complete': {
      if (current === 'launching' || current === 'igniting') {
        return 'resetting';
      }
      return current;
    }

    case 'reset-committed': {
      if (current !== 'resetting') return current;
      const shouldReappear =
        !event.modalOpen &&
        Number.isFinite(event.scrollY) &&
        event.scrollY > SHOW_SCROLL_THRESHOLD;
      return shouldReappear ? 'visible' : 'hidden';
    }

    default:
      return current;
  }
}

/**
 * Computes exact CSS presentation directives for the rocket wrapper across all 5 states.
 * Guarantees 'resetting' applies visibility:hidden, opacity:0, pointer-events:none,
 * and transition:none BEFORE snapping transform back to translate3d(0, 0, 0).
 */
export function getRocketWrapperPresentation(
  state: RocketScrollState,
  prefersReducedMotion: boolean,
): RocketWrapperPresentation {
  switch (state) {
    case 'visible':
      return {
        visibility: 'visible',
        opacity: 1,
        pointerEvents: 'auto',
        transform: 'translate3d(0, 0, 0)',
        transition: prefersReducedMotion ? 'none' : 'opacity 180ms ease-out',
        shouldRenderLoop: true,
      };

    case 'igniting':
      return {
        visibility: 'visible',
        opacity: 1,
        pointerEvents: 'none',
        transform: 'translate3d(0, 4px, 0)',
        transition: prefersReducedMotion
          ? 'none'
          : `transform ${ROCKET_IGNITION_MS}ms ease-out`,
        shouldRenderLoop: true,
      };

    case 'launching':
      return {
        visibility: 'visible',
        opacity: 0,
        pointerEvents: 'none',
        transform: 'translate3d(0, -115vh, 0)',
        transition: prefersReducedMotion
          ? 'none'
          : `transform ${ROCKET_LAUNCH_MS}ms cubic-bezier(0.32, 0, 0.2, 1), opacity 180ms ease-in ${Math.max(0, ROCKET_LAUNCH_MS - 180)}ms`,
        shouldRenderLoop: true,
      };

    case 'resetting':
    case 'hidden':
    default:
      return {
        visibility: 'hidden',
        opacity: 0,
        pointerEvents: 'none',
        transform: 'translate3d(0, 0, 0)',
        transition: 'none',
        shouldRenderLoop: false,
      };
  }
}
