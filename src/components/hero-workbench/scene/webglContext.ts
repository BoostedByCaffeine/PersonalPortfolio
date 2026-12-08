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

/**
 * Acquires a WebGL context on the single live canvas using a progressive fallback
 * chain (WebGL2 AA -> WebGL2 low-power -> WebGL1 -> experimental-webgl) with
 * `failIfMajorPerformanceCaveat: false` and zero throwaway probe contexts.
 */
export function acquireResilientWebGLContext(
  canvas: MinimalCanvasLike,
): AcquiredWebGLContext | null {
  for (const candidate of CONTEXT_CANDIDATES) {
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
}

/**
 * Computes balanced GPU cost limits per device class without removing scene objects
 * or sacrificing silhouette/lighting craft.
 */
export function computeWorkbenchQualityProfile(
  input: QualityProfileInput,
): WorkbenchQualityProfile {
  const safeDpr = Math.max(1, Number.isFinite(input.devicePixelRatio) ? input.devicePixelRatio : 1);
  const cores = input.hardwareConcurrency ?? 8;
  const isConstrainedHardware = cores <= 4 || input.mobileMode || !input.isWebGL2;

  if (input.isSoftwareGl) {
    return {
      dprCap: 1,
      enableShadows: false,
      shadowMapSize: 512,
      useEnvironmentMap: input.isWebGL2,
      enableDamping: false,
      idleTargetFps: 0,
      activeSoftwareCooldownMs: 80,
      maxAnisotropy: 1,
    };
  }

  if (isConstrainedHardware) {
    return {
      dprCap: Math.min(safeDpr, 1.25),
      enableShadows: input.isWebGL2 && !input.mobileMode,
      shadowMapSize: 512,
      useEnvironmentMap: input.isWebGL2,
      enableDamping: true,
      idleTargetFps: 15,
      activeSoftwareCooldownMs: 0,
      maxAnisotropy: 2,
    };
  }

  return {
    dprCap: Math.min(safeDpr, 1.5),
    enableShadows: true,
    shadowMapSize: 1024,
    useEnvironmentMap: true,
    enableDamping: true,
    idleTargetFps: 18,
    activeSoftwareCooldownMs: 0,
    maxAnisotropy: 4,
  };
}

/**
 * Determines whether the workbench render loop should run at full interactive 60fps,
 * low-power ambient pacing (~15-18fps), or zero-load on-demand standby.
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

  if (state.isSoftwareGl || state.prefersReducedMotion) {
    return 'on-demand';
  }

  return 'idle-ambient';
}
