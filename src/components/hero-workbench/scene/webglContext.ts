export type WebGLContextTier = 'webgl2-aa' | 'webgl2-lite' | 'webgl1-lite';

export interface AcquiredWebGLContext {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  tier: WebGLContextTier;
  isWebGL2: boolean;
  antialias: boolean;
  powerPreference: 'default' | 'low-power';
  isSoftwareGl: boolean;
  rendererName: string;
}

export interface WorkbenchQualityProfile {
  dprCap: number;
  enableShadows: boolean;
  shadowMapSize: number;
  useEnvironmentMap: boolean;
  enableDamping: boolean;
  idleTargetFps: number;
  activeSoftwareCooldownMs: number;
  maxAnisotropy: number;
  crtSupersampleScale: number;
}

export interface WorkbenchActivityState {
  mode: 'IDLE' | 'INSERTING' | 'PLAYING' | 'EJECTING' | 'INSPECTING';
  isSoftwareGl: boolean;
  prefersReducedMotion: boolean;
  hasActiveTransition: boolean;
  interactionAwake: boolean;
  crtDirty: boolean;
}

export type FramePacingMode = 'active' | 'idle-ambient' | 'on-demand';

export const SOFTWARE_GL_REGEX =
  /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Microsoft Basic|ANGLE.*SwiftShader/i;

export function isSoftwareRendererName(rendererName: string): boolean {
  return SOFTWARE_GL_REGEX.test(rendererName);
}

export function readRendererName(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
): string {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const unmasked = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (typeof unmasked === 'string' && unmasked.length > 0) {
        return unmasked;
      }
    }
    const fallback = gl.getParameter(gl.RENDERER);
    return typeof fallback === 'string' ? fallback : '';
  } catch {
    return '';
  }
}

interface ContextCandidate {
  contextType: 'webgl2' | 'webgl' | 'experimental-webgl';
  tier: WebGLContextTier;
  antialias: boolean;
  powerPreference: 'default' | 'low-power';
  attributes: WebGLContextAttributes;
}

const CONTEXT_CANDIDATES: readonly ContextCandidate[] = [
  {
    contextType: 'webgl2',
    tier: 'webgl2-aa',
    antialias: true,
    powerPreference: 'default',
    attributes: {
      alpha: false,
      antialias: true,
      depth: true,
      stencil: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
      preserveDrawingBuffer: false,
    },
  },
  {
    contextType: 'webgl2',
    tier: 'webgl2-lite',
    antialias: false,
    powerPreference: 'low-power',
    attributes: {
      alpha: false,
      antialias: false,
      depth: true,
      stencil: false,
      powerPreference: 'low-power',
      failIfMajorPerformanceCaveat: false,
      preserveDrawingBuffer: false,
    },
  },
  {
    contextType: 'webgl',
    tier: 'webgl1-lite',
    antialias: false,
    powerPreference: 'low-power',
    attributes: {
      alpha: false,
      antialias: false,
      depth: true,
      stencil: false,
      powerPreference: 'low-power',
      failIfMajorPerformanceCaveat: false,
      preserveDrawingBuffer: false,
    },
  },
  {
    contextType: 'experimental-webgl',
    tier: 'webgl1-lite',
    antialias: false,
    powerPreference: 'low-power',
    attributes: {
      alpha: false,
      antialias: false,
      depth: true,
      stencil: false,
      failIfMajorPerformanceCaveat: false,
      preserveDrawingBuffer: false,
    },
  },
];

export interface MinimalCanvasLike {
  getContext(
    contextId: string,
    options?: WebGLContextAttributes,
  ): WebGLRenderingContext | WebGL2RenderingContext | RenderingContext | null;
}

export const WORKBENCH_SAFE_TIER_KEY = 'av-workbench-safe-tier';

export interface AcquireContextOptions {
  preferLowPower?: boolean;
}

/**
 * Acquires a WebGL context on the single live canvas using a progressive fallback
 * chain (WebGL2 AA -> WebGL2 low-power -> WebGL1 -> experimental-webgl) with
 * `failIfMajorPerformanceCaveat: false` and zero throwaway probe contexts.
 * When `preferLowPower` is true (e.g. after a previous WebGL context loss),
 * MSAA (`webgl2-aa`) is skipped immediately to reduce GPU memory and TDR risk.
 */
export function acquireResilientWebGLContext(
  canvas: MinimalCanvasLike,
  options?: AcquireContextOptions,
): AcquiredWebGLContext | null {
  const candidates = options?.preferLowPower
    ? CONTEXT_CANDIDATES.filter((c) => c.tier !== 'webgl2-aa')
    : CONTEXT_CANDIDATES;

  for (const candidate of candidates) {
    try {
      const ctx = canvas.getContext(
        candidate.contextType,
        candidate.attributes,
      ) as WebGLRenderingContext | WebGL2RenderingContext | null;
      if (!ctx) continue;

      if (
        typeof ctx.isContextLost === 'function' &&
        ctx.isContextLost()
      ) {
        continue;
      }

      const rendererName = readRendererName(ctx);
      const isSoftwareGl = isSoftwareRendererName(rendererName);
      const isWebGL2 = candidate.contextType === 'webgl2';

      return {
        gl: ctx,
        tier: candidate.tier,
        isWebGL2,
        antialias: candidate.antialias && !isSoftwareGl,
        powerPreference: candidate.powerPreference,
        isSoftwareGl,
        rendererName,
      };
    } catch {
      // Try next fallback tier cleanly
    }
  }

  return null;
}

export interface QualityProfileInput {
  isSoftwareGl: boolean;
  isWebGL2: boolean;
  mobileMode: boolean;
  devicePixelRatio: number;
  hardwareConcurrency?: number;
  safeTier?: boolean;
}

export const CRT_HD_SUPERSAMPLE_SCALE = 1.6; // 640×480 logical -> 1024×768 HD CRT CanvasTexture

/**
 * Computes balanced GPU cost limits per device class without removing scene objects
 * or sacrificing silhouette/lighting craft.
 * - Real-time shadow maps stay disabled globally so laptops remain cool while
 *   hardware MSAA, 1.75× desktop (1.5× mobile) DPR, 8× texture anisotropy, and
 *   1024×768 CRT phosphor rendering keep the workbench razor-sharp.
 * - Safe-tier (post-context-loss) disables MSAA and PMREM at 1× DPR.
 * - PMREM environment map is gated to desktop hardware WebGL2 with >= 6 cores.
 * - Idle pacing defaults to strict on-demand (`idleTargetFps: 0`) for near-zero GPU load.
 */
export function computeWorkbenchQualityProfile(
  input: QualityProfileInput,
): WorkbenchQualityProfile {
  const safeDpr = Math.max(
    1,
    Number.isFinite(input.devicePixelRatio) ? input.devicePixelRatio : 1,
  );
  const cores = input.hardwareConcurrency ?? 8;
  const isConstrainedHardware = cores <= 4 || input.mobileMode || !input.isWebGL2;

  if (input.safeTier) {
    return {
      dprCap: 1,
      enableShadows: false,
      shadowMapSize: 512,
      useEnvironmentMap: false,
      enableDamping: false,
      idleTargetFps: 0,
      activeSoftwareCooldownMs: input.isSoftwareGl ? 80 : 0,
      maxAnisotropy: 1,
      crtSupersampleScale: 1,
    };
  }

  if (input.isSoftwareGl) {
    return {
      dprCap: 1,
      enableShadows: false,
      shadowMapSize: 512,
      useEnvironmentMap: false,
      enableDamping: false,
      idleTargetFps: 0,
      activeSoftwareCooldownMs: 80,
      maxAnisotropy: 1,
      crtSupersampleScale: 1,
    };
  }

  if (!input.isWebGL2) {
    return {
      dprCap: 1,
      enableShadows: false,
      shadowMapSize: 512,
      useEnvironmentMap: false,
      enableDamping: true,
      idleTargetFps: 0,
      activeSoftwareCooldownMs: 0,
      maxAnisotropy: 1,
      crtSupersampleScale: 1,
    };
  }

  if (isConstrainedHardware) {
    return {
      dprCap: Math.min(safeDpr, 1.5),
      enableShadows: false,
      shadowMapSize: 512,
      useEnvironmentMap: false,
      enableDamping: true,
      idleTargetFps: 0,
      activeSoftwareCooldownMs: 0,
      maxAnisotropy: 8,
      crtSupersampleScale: CRT_HD_SUPERSAMPLE_SCALE,
    };
  }

  return {
    dprCap: Math.min(safeDpr, 1.75),
    enableShadows: false,
    shadowMapSize: 512,
    useEnvironmentMap: input.isWebGL2 && !input.mobileMode && cores >= 6,
    enableDamping: true,
    idleTargetFps: 0,
    activeSoftwareCooldownMs: 0,
    maxAnisotropy: 8,
    crtSupersampleScale: CRT_HD_SUPERSAMPLE_SCALE,
  };
}

/**
 * Determines whether the workbench render loop should run at full interactive 60fps
 * or strict zero-load on-demand standby. When IDLE and settled with no active user
 * interaction or transition, returns `'on-demand'` across all GPUs so the 3D hero
 * consumes near-zero GPU power until hovered, orbited, or woken by the 2Hz BIOS tick.
 */
export function computeWorkbenchFrameDecision(
  state: WorkbenchActivityState,
): FramePacingMode {
  if (
    state.mode !== 'IDLE' ||
    state.hasActiveTransition ||
    state.interactionAwake
  ) {
    return 'active';
  }

  return 'on-demand';
}
