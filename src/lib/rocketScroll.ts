export const SHOW_SCROLL_THRESHOLD = 400;
export const SCROLL_RESET_TOP_THRESHOLD = 80;
export const ROCKET_IGNITION_MS = 160;
export const ROCKET_LAUNCH_MS = 680;
export const ROCKET_TOTAL_LIFTOFF_MS = ROCKET_IGNITION_MS + ROCKET_LAUNCH_MS;
export const ROCKET_MAX_TRIANGLE_BUDGET = 4000;
export const ROCKET_ESTIMATED_TRIANGLES = 3368;
export const ROCKET_ROLL_PERIOD_S = 12;
export const ROCKET_ROLL_DURATION_S = 1.35;

export interface RocketIdlePose {
  posX: number;
  posY: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  hatSwayZ: number;
  pilotGlow: number;
  isRolling: boolean;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Computes deterministic target pose for the 3D capsule rocket in idle zero-G hover
 * or pre-flight hover arming:
 * - Idle: organic figure-8 Lissajous float, front-preserving attitude sway (±21° yaw
 *   so the circular glass porthole stays facing the viewer), smooth 360° telemetry roll
 *   every 12s, soft Santa hat secondary sway, and breathing warm nozzle pilot core.
 * - Hover: crisp upright launch lock, subtle high-frequency pre-ignition micro-rumble,
 *   and elevated pilot thruster glow ready for liftoff.
 */
export function computeRocketIdlePose(
  elapsedSec: number,
  isHovered: boolean,
): RocketIdlePose {
  const t = Number.isFinite(elapsedSec) && elapsedSec >= 0 ? elapsedSec : 0;

  if (isHovered) {
    return {
      posX: Math.sin(t * 58) * 0.009,
      posY: 0.075 + Math.sin(t * 3.4) * 0.018,
      rotX: 0.045,
      rotY: 0,
      rotZ: Math.cos(t * 46) * 0.012,
      hatSwayZ: Math.sin(t * 14) * 0.04,
      pilotGlow: 0.72 + Math.sin(t * 18) * 0.12,
      isRolling: false,
    };
  }

  const cycleTime = t % ROCKET_ROLL_PERIOD_S;
  const rollStart = ROCKET_ROLL_PERIOD_S - ROCKET_ROLL_DURATION_S;
  let rollYaw = 0;
  let rollBank = 0;
  let isRolling = false;

  if (cycleTime >= rollStart) {
    const u = Math.min(1, Math.max(0, (cycleTime - rollStart) / ROCKET_ROLL_DURATION_S));
    rollYaw = easeInOutCubic(u) * Math.PI * 2;
    rollBank = Math.sin(u * Math.PI) * 0.14;
    isRolling = true;
  }

  const posX = Math.sin(t * 0.92) * 0.028;
  const posY = 0.02 + Math.sin(t * 1.84) * 0.062;
  const rotX = 0.08 + Math.cos(t * 1.25) * 0.055;
  const baseYaw = Math.sin(t * 0.78) * 0.36;
  const rotY = baseYaw + rollYaw;
  const rotZ = -Math.cos(t * 0.92) * 0.055 + rollBank;
  const hatSwayZ = Math.sin(t * 1.84 - 0.55) * 0.08 - rotZ * 0.45;
  const pilotGlow = 0.22 + 0.14 * (0.5 + 0.5 * Math.sin(t * 2.6));

  return {
    posX,
    posY,
    rotX,
    rotY,
    rotZ,
    hatSwayZ,
    pilotGlow,
    isRolling,
  };
}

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
