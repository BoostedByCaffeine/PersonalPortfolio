import * as THREE from 'three';

export interface CrtMaterialHandle {
  material: THREE.ShaderMaterial;
  texture: THREE.CanvasTexture;
  setTint: (hexColor: string) => void;
  setTime: (elapsedSeconds: number) => void;
  setScanlineIntensity: (intensity: number) => void;
  setCloseUpMode: (isCloseUp: boolean) => void;
  markDirty: () => void;
  dispose: () => void;
}

export interface CrtMaterialOptions {
  isWebGL2?: boolean;
  maxAnisotropy?: number;
}

const CRT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CRT_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uTint;
  uniform float uTime;
  uniform float uScanlineIntensity;

  varying vec2 vUv;

  void main() {
    // Filtered sampling with WebGL2 mipmaps preserves fine CRT typography at every camera distance
    vec4 texel = texture2D(uMap, vUv);
    vec3 baseColor = texel.rgb;

    // Calibrated phosphor tint: preserves deep CRT blacks while tinting lit pixels subtly
    float lum = dot(baseColor, vec3(0.299, 0.587, 0.114));
    vec3 tinted = mix(baseColor, baseColor * uTint * 1.08, 0.30);
    vec3 color = mix(baseColor, tinted, smoothstep(0.05, 0.32, lum));

    // Fine 240-line horizontal scanline grille with screen-space derivative Nyquist attenuation
    // to completely eliminate overview moire/banding while staying razor-sharp up close
    float scanlineCyclesPerPixel = fwidth(vUv.y) * 240.0;
    float nyquistFade = 1.0 - smoothstep(0.28, 0.72, scanlineCyclesPerPixel);
    float scanlineWave = sin(vUv.y * 240.0 * 3.14159265 * 2.0);
    float scanMask = 1.0 - (uScanlineIntensity * nyquistFade * (0.5 - 0.5 * scanlineWave));
    color *= scanMask;

    // Soft glass edge vignette
    vec2 centered = (vUv - 0.5) * 2.0;
    float edgeDist = dot(centered, centered);
    float vignette = 1.0 - smoothstep(0.75, 1.85, edgeDist) * 0.22;
    color *= vignette;

    // Subtle static studio reflection band across top-left glass curve
    float glareBand = smoothstep(0.55, 0.92, 1.0 - abs((vUv.x * 0.85 + vUv.y * 0.55) - 0.95));
    float topMask = smoothstep(0.35, 0.98, vUv.y);
    color += vec3(0.028) * glareBand * topMask;

    // Minimal ambient phosphor floor so screen glass reads as powered CRT
    color = max(color, vec3(0.025, 0.027, 0.031));

    // Tiny breathing micro-stability (imperceptible flicker)
    color *= 0.996 + 0.004 * sin(uTime * 3.0);

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createCrtMaterial(
  canvas: HTMLCanvasElement,
  initialTintHex: string,
  options?: CrtMaterialOptions,
): CrtMaterialHandle {
  const useMipmaps = options?.isWebGL2 !== false;
  const maxAnisotropy = Math.max(1, options?.maxAnisotropy ?? 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = useMipmaps
    ? THREE.LinearMipmapLinearFilter
    : THREE.LinearFilter;
  texture.generateMipmaps = useMipmaps;
  texture.anisotropy = maxAnisotropy;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTint: { value: new THREE.Color(initialTintHex) },
      uTime: { value: 0 },
      uScanlineIntensity: { value: 0.035 },
    },
    vertexShader: CRT_VERTEX_SHADER,
    fragmentShader: CRT_FRAGMENT_SHADER,
    toneMapped: false,
  });

  let isCloseUpMode = false;

  return {
    material,
    texture,
    setTint(hexColor: string) {
      material.uniforms.uTint.value.set(hexColor);
    },
    setTime(elapsedSeconds: number) {
      material.uniforms.uTime.value = elapsedSeconds;
    },
    setScanlineIntensity(intensity: number) {
      material.uniforms.uScanlineIntensity.value = intensity;
    },
    setCloseUpMode(isCloseUp: boolean) {
      if (isCloseUpMode === isCloseUp) return;
      isCloseUpMode = isCloseUp;
      const shouldUseMipmaps = useMipmaps && !isCloseUp;
      texture.generateMipmaps = shouldUseMipmaps;
      texture.minFilter = shouldUseMipmaps
        ? THREE.LinearMipmapLinearFilter
        : THREE.LinearFilter;
      texture.needsUpdate = true;
    },
    markDirty() {
      texture.needsUpdate = true;
    },
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}
