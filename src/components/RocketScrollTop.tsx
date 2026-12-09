'use client';

import { useEffect, useRef, useState } from 'react';
import { Rocket } from 'lucide-react';
import * as THREE from 'three';
import {
  ROCKET_IGNITION_MS,
  ROCKET_LAUNCH_MS,
  SHOW_SCROLL_THRESHOLD,
  getNextRocketPhase,
  shouldShowRocketButton,
  type RocketLaunchPhase,
} from '../lib/rocketScroll';
import { useChristmasTheme } from '../lib/seasonal';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';

interface ExhaustParticle {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
}

interface RocketSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  rocketGroup: THREE.Group;
  hullMat: THREE.MeshStandardMaterial;
  finMat: THREE.MeshStandardMaterial;
  portholeRimMat: THREE.MeshStandardMaterial;
  nozzleMat: THREE.MeshStandardMaterial;
  nozzleCoreMat: THREE.MeshBasicMaterial;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  flameGroup: THREE.Group;
  snowCapMesh: THREE.Mesh;
  snowCapMat: THREE.MeshStandardMaterial;
  particleMat: THREE.MeshBasicMaterial;
  particles: ExhaustParticle[];
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  thrusterLight: THREE.PointLight;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

function buildSweptFinGeometry(): THREE.BufferGeometry {
  // Low-poly 3D swept trapezoid fin prism (12 triangles per fin)
  const t = 0.024;
  const positions = new Float32Array([
    // +Z side
    0.0, 0.24, t,
    0.26, -0.14, t,
    0.22, -0.24, t,
    0.0, -0.10, t,
    // -Z side
    0.0, 0.24, -t,
    0.26, -0.14, -t,
    0.22, -0.24, -t,
    0.0, -0.10, -t,
  ]);
  const indices = [
    // Front (+Z)
    0, 1, 2, 0, 2, 3,
    // Back (-Z)
    4, 6, 5, 4, 7, 6,
    // Leading edge
    0, 4, 5, 0, 5, 1,
    // Outer tip
    1, 5, 6, 1, 6, 2,
    // Trailing edge
    2, 6, 7, 2, 7, 3,
    // Root
    3, 7, 4, 3, 4, 0,
  ];
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function createProceduralRocketScene(
  canvas: HTMLCanvasElement,
): RocketSceneHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
      failIfMajorPerformanceCaveat: false,
    });
  } catch {
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = false;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(
    Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.5),
  );

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 64 / 96, 0.1, 20);
  camera.position.set(0, 0.08, 4.15);
  camera.lookAt(0, -0.05, 0);

  const hemiLight = new THREE.HemisphereLight('#FFFFFF', '#3F3F46', 1.35);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFFFFF', 2.0);
  keyLight.position.set(2.2, 3.0, 2.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#E4E4E7', 1.5);
  rimLight.position.set(-2.6, 1.4, -1.8);
  scene.add(rimLight);

  const thrusterLight = new THREE.PointLight('#F59E0B', 0, 2.4, 1.8);
  thrusterLight.position.set(0, -1.02, 0.2);
  scene.add(thrusterLight);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const rocketGroup = new THREE.Group();
  scene.add(rocketGroup);

  // 1. Matte brushed platinum fuselage (LatheGeometry, 8 radial segments = 96 tris)
  const hullProfile = [
    new THREE.Vector2(0.001, 0.92),
    new THREE.Vector2(0.14, 0.68),
    new THREE.Vector2(0.26, 0.36),
    new THREE.Vector2(0.31, 0.02),
    new THREE.Vector2(0.28, -0.34),
    new THREE.Vector2(0.21, -0.58),
    new THREE.Vector2(0.13, -0.62),
  ];
  const hullGeo = new THREE.LatheGeometry(hullProfile, 8);
  hullGeo.computeVertexNormals();
  geometries.push(hullGeo);

  const hullMat = new THREE.MeshStandardMaterial({
    color: '#D4D4D8',
    metalness: 0.56,
    roughness: 0.34,
  });
  materials.push(hullMat);

  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  rocketGroup.add(hullMesh);

  // 2. Three obsidian swept tail fins (3 x 12 = 36 tris)
  const finGeo = buildSweptFinGeometry();
  geometries.push(finGeo);

  const finMat = new THREE.MeshStandardMaterial({
    color: '#18181B',
    metalness: 0.35,
    roughness: 0.48,
  });
  materials.push(finMat);

  for (let i = 0; i < 3; i++) {
    const finHolder = new THREE.Group();
    finHolder.rotation.y = (i * Math.PI * 2) / 3 + Math.PI / 6;
    const finMesh = new THREE.Mesh(finGeo, finMat);
    finMesh.position.set(0.21, -0.44, 0);
    finHolder.add(finMesh);
    rocketGroup.add(finHolder);
  }

  // 3. Subtle circular porthole rim + recessed obsidian glass (64 + 8 = 72 tris)
  const portholeRimGeo = new THREE.TorusGeometry(0.12, 0.024, 4, 8);
  geometries.push(portholeRimGeo);
  const portholeRimMat = new THREE.MeshStandardMaterial({
    color: '#F4F4F5',
    metalness: 0.65,
    roughness: 0.25,
  });
  materials.push(portholeRimMat);

  const portholeRim = new THREE.Mesh(portholeRimGeo, portholeRimMat);
  portholeRim.position.set(0, 0.16, 0.295);
  rocketGroup.add(portholeRim);

  const portholeGlassGeo = new THREE.CircleGeometry(0.105, 8);
  geometries.push(portholeGlassGeo);
  const portholeGlassMat = new THREE.MeshStandardMaterial({
    color: '#09090B',
    metalness: 0.25,
    roughness: 0.16,
  });
  materials.push(portholeGlassMat);

  const portholeGlass = new THREE.Mesh(portholeGlassGeo, portholeGlassMat);
  portholeGlass.position.set(0, 0.16, 0.302);
  rocketGroup.add(portholeGlass);

  // 4. Tapered dark engine nozzle bell + warm inner glow disc (16 + 8 = 24 tris)
  const nozzleGeo = new THREE.CylinderGeometry(0.13, 0.20, 0.22, 8, 1, true);
  geometries.push(nozzleGeo);
  const nozzleMat = new THREE.MeshStandardMaterial({
    color: '#27272A',
    metalness: 0.52,
    roughness: 0.44,
    side: THREE.DoubleSide,
  });
  materials.push(nozzleMat);

  const nozzleMesh = new THREE.Mesh(nozzleGeo, nozzleMat);
  nozzleMesh.position.set(0, -0.71, 0);
  rocketGroup.add(nozzleMesh);

  const nozzleCoreGeo = new THREE.CircleGeometry(0.145, 8);
  geometries.push(nozzleCoreGeo);
  const nozzleCoreMat = new THREE.MeshBasicMaterial({
    color: '#F59E0B',
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
  });
  materials.push(nozzleCoreMat);

  const nozzleCore = new THREE.Mesh(nozzleCoreGeo, nozzleCoreMat);
  nozzleCore.rotation.x = Math.PI / 2;
  nozzleCore.position.set(0, -0.78, 0);
  rocketGroup.add(nozzleCore);

  // 5. Procedural thruster flame cones (14 + 12 = 26 tris)
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, -0.82, 0);
  flameGroup.visible = false;
  rocketGroup.add(flameGroup);

  const flameOuterGeo = new THREE.ConeGeometry(0.16, 0.64, 7, 1, true);
  flameOuterGeo.rotateX(Math.PI);
  flameOuterGeo.translate(0, -0.32, 0);
  geometries.push(flameOuterGeo);

  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: '#F59E0B',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(flameOuterMat);
  flameGroup.add(new THREE.Mesh(flameOuterGeo, flameOuterMat));

  const flameInnerGeo = new THREE.ConeGeometry(0.085, 0.38, 6, 1, true);
  flameInnerGeo.rotateX(Math.PI);
  flameInnerGeo.translate(0, -0.19, 0);
  geometries.push(flameInnerGeo);

  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: '#FEF3C7',
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(flameInnerMat);
  flameGroup.add(new THREE.Mesh(flameInnerGeo, flameInnerMat));

  // 6. Winter Mode contoured 3D nosecone snow cap (8 seg x 2 bands = 32 tris)
  const snowProfile = [
    new THREE.Vector2(0.001, 0.955),
    new THREE.Vector2(0.155, 0.69),
    new THREE.Vector2(0.245, 0.49),
  ];
  const snowCapGeo = new THREE.LatheGeometry(snowProfile, 8);
  snowCapGeo.computeVertexNormals();
  geometries.push(snowCapGeo);

  const snowCapMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    metalness: 0.05,
    roughness: 0.88,
  });
  materials.push(snowCapMat);

  const snowCapMesh = new THREE.Mesh(snowCapGeo, snowCapMat);
  snowCapMesh.visible = false;
  rocketGroup.add(snowCapMesh);

  // 7. Exhaust / Winter frost particles (6 low-poly tetrahedra = 24 tris)
  // Total scene geometry: 96 + 36 + 72 + 24 + 26 + 32 + 24 = 310 triangles (< 350 budget)
  const particleGeo = new THREE.TetrahedronGeometry(0.044, 0);
  geometries.push(particleGeo);

  const particleMat = new THREE.MeshBasicMaterial({
    color: '#E4E4E7',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  materials.push(particleMat);

  const particles: ExhaustParticle[] = [];
  for (let i = 0; i < 6; i++) {
    const mesh = new THREE.Mesh(particleGeo, particleMat);
    mesh.visible = false;
    scene.add(mesh);
    particles.push({
      mesh,
      age: (i / 6) * 0.45,
      life: 0.45,
      vx: ((i % 3) - 1) * 0.16,
      vy: -1.15 - (i % 2) * 0.35,
      vz: (((i + 1) % 3) - 1) * 0.12,
    });
  }

  return {
    renderer,
    scene,
    camera,
    rocketGroup,
    hullMat,
    finMat,
    portholeRimMat,
    nozzleMat,
    nozzleCoreMat,
    flameOuterMat,
    flameInnerMat,
    flameGroup,
    snowCapMesh,
    snowCapMat,
    particleMat,
    particles,
    hemiLight,
    keyLight,
    rimLight,
    thrusterLight,
    geometries,
    materials,
  };
}

function applyThemeToRocket(handle: RocketSceneHandle, isDark: boolean): void {
  if (isDark) {
    handle.hullMat.color.set('#D4D4D8');
    handle.hullMat.metalness = 0.56;
    handle.hullMat.roughness = 0.32;
    handle.finMat.color.set('#27272A');
    handle.portholeRimMat.color.set('#FAFAFA');
    handle.nozzleMat.color.set('#27272A');
    handle.snowCapMat.color.set('#FFFFFF');
    handle.hemiLight.intensity = 1.45;
    handle.keyLight.intensity = 2.15;
    handle.rimLight.intensity = 1.65;
  } else {
    handle.hullMat.color.set('#8A8A96');
    handle.hullMat.metalness = 0.56;
    handle.hullMat.roughness = 0.34;
    handle.finMat.color.set('#141417');
    handle.portholeRimMat.color.set('#F4F4F5');
    handle.nozzleMat.color.set('#18181B');
    handle.snowCapMat.color.set('#FFFFFF');
    handle.hemiLight.intensity = 1.4;
    handle.keyLight.intensity = 2.05;
    handle.rimLight.intensity = 1.85;
  }
}

function renderStaticRocketFrame(
  handle: RocketSceneHandle,
  isHovered: boolean,
): void {
  handle.rocketGroup.position.set(0, 0.02, 0);
  handle.rocketGroup.rotation.set(0.08, 0, 0);
  handle.flameGroup.visible = false;
  handle.nozzleCoreMat.opacity = isHovered ? 0.65 : 0.14;
  handle.thrusterLight.intensity = isHovered ? 1.1 : 0;
  for (const p of handle.particles) {
    p.mesh.visible = false;
  }
  handle.renderer.render(handle.scene, handle.camera);
}

/**
 * Live procedural Three.js 3D launchable rocket floating directly on a
 * transparent bottom-right canvas (no circle border, no box background).
 * Supports Light/Dark studio lighting, Winter Mode 3D nosecone snow cap +
 * frost exhaust particles, hover upright stabilization, ignition recoil +
 * full-viewport liftoff synced with smooth scroll-to-top, strict rAF pausing
 * when hidden, and prefers-reduced-motion static frame support.
 */
export default function RocketScrollTop() {
  const prefersReducedMotion = useSafeReducedMotion();
  const { isChristmasEnabled } = useChristmasTheme();

  const [scrollYValue, setScrollYValue] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [phase, setPhase] = useState<RocketLaunchPhase>('idle');
  const [webglFailed, setWebglFailed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneHandleRef = useRef<RocketSceneHandle | null>(null);
  const ignitionTimerRef = useRef<number | null>(null);
  const launchTimerRef = useRef<number | null>(null);

  // Live refs read inside the WebGL animation tick without re-mounting the canvas
  const hoveredRef = useRef(hovered);
  const phaseRef = useRef<RocketLaunchPhase>(phase);
  const winterRef = useRef(isChristmasEnabled);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const darkRef = useRef(isDark);
  const shouldShowRef = useRef(false);

  const shouldShow = shouldShowRocketButton(scrollYValue, modalOpen, phase);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    winterRef.current = isChristmasEnabled;
  }, [isChristmasEnabled]);

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  useEffect(() => {
    darkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    shouldShowRef.current = shouldShow;
  }, [shouldShow]);

  // Observe scroll position (crosses 400px visibility threshold cleanly)
  useEffect(() => {
    const syncScroll = () => {
      const y = window.scrollY;
      setScrollYValue((prev) => {
        const prevVisible = prev > SHOW_SCROLL_THRESHOLD;
        const nextVisible = y > SHOW_SCROLL_THRESHOLD;
        return prevVisible === nextVisible ? prev : y;
      });
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, []);

  // Observe Light/Dark theme class and open modal dialogs
  useEffect(() => {
    const syncThemeAndModals = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
      setModalOpen(document.querySelector('[role="dialog"]') !== null);
    };

    syncThemeAndModals();

    const docObserver = new MutationObserver(syncThemeAndModals);
    docObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const bodyObserver = new MutationObserver(syncThemeAndModals);
    bodyObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['role'],
    });

    return () => {
      docObserver.disconnect();
      bodyObserver.disconnect();
    };
  }, []);

  // Clear pending liftoff timers on unmount
  useEffect(() => {
    return () => {
      if (ignitionTimerRef.current !== null) {
        window.clearTimeout(ignitionTimerRef.current);
      }
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
    };
  }, []);

  // Initialize isolated Three.js canvas once and manage disposal cleanly
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handle = createProceduralRocketScene(canvas);
    if (!handle) {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    sceneHandleRef.current = handle;

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(Math.round(rect.width), 54);
      const h = Math.max(Math.round(rect.height), 80);
      handle.camera.aspect = w / h;
      handle.camera.updateProjectionMatrix();
      handle.renderer.setSize(w, h, false);
    };

    syncCanvasSize();
    applyThemeToRocket(handle, darkRef.current);
    handle.snowCapMesh.visible = winterRef.current;
    handle.renderer.render(handle.scene, handle.camera);

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
      if (sceneHandleRef.current) {
        handle.renderer.render(handle.scene, handle.camera);
      }
    });
    resizeObserver.observe(canvas);

    return () => {
      resizeObserver.disconnect();
      for (const geom of handle.geometries) {
        geom.dispose();
      }
      for (const mat of handle.materials) {
        mat.dispose();
      }
      handle.renderer.dispose();
      sceneHandleRef.current = null;
    };
  }, []);

  // Sync theme / Winter Mode updates immediately even when reduced-motion renders static frames
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle) return;
    applyThemeToRocket(handle, isDark);
    handle.snowCapMesh.visible = isChristmasEnabled;
    if (shouldShow) {
      handle.renderer.render(handle.scene, handle.camera);
    }
  }, [isDark, isChristmasEnabled, shouldShow]);

  // Run rAF strictly only while visible, unpaused, and motion is allowed
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle || !shouldShow) return;

    // Reduced-motion: render one crisp static 3D frame and stop
    if (prefersReducedMotion) {
      renderStaticRocketFrame(handle, hoveredRef.current);
      return;
    }

    let rafId: number | null = null;
    let lastTime = performance.now();
    let elapsed = 0;

    const step = (now: number) => {
      rafId = null;
      if (!shouldShowRef.current || document.hidden) return;

      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;
      elapsed += dt;

      const currentPhase = phaseRef.current;
      const isHovered = hoveredRef.current;
      const isWinter = winterRef.current;

      handle.snowCapMesh.visible = isWinter;

      if (currentPhase === 'igniting') {
        // Brief downward recoil + micro-vibration while flame ignites
        const jitterX = (Math.sin(elapsed * 78) * 0.032);
        const jitterZ = (Math.cos(elapsed * 64) * 0.024);
        handle.rocketGroup.position.set(jitterX, -0.11, jitterZ);
        handle.rocketGroup.rotation.y += (0 - handle.rocketGroup.rotation.y) * Math.min(1, dt * 14);
        handle.rocketGroup.rotation.x += (0.04 - handle.rocketGroup.rotation.x) * Math.min(1, dt * 12);
      } else if (currentPhase === 'launching') {
        // Upright thrust stabilized during viewport liftoff
        handle.rocketGroup.position.x *= 0.85;
        handle.rocketGroup.position.y += (0.08 - handle.rocketGroup.position.y) * Math.min(1, dt * 10);
        handle.rocketGroup.position.z = 0;
        handle.rocketGroup.rotation.y += (0 - handle.rocketGroup.rotation.y) * Math.min(1, dt * 14);
        handle.rocketGroup.rotation.x += (0.02 - handle.rocketGroup.rotation.x) * Math.min(1, dt * 10);
      } else if (isHovered) {
        // Hover/focus: stabilize upright facing viewer with gentle poised lift
        const targetRotY = Math.round(handle.rocketGroup.rotation.y / (Math.PI * 2)) * (Math.PI * 2);
        handle.rocketGroup.rotation.y +=
          (targetRotY - handle.rocketGroup.rotation.y) * Math.min(1, dt * 8.5);
        handle.rocketGroup.rotation.x +=
          (0.08 - handle.rocketGroup.rotation.x) * Math.min(1, dt * 8);
        handle.rocketGroup.position.x *= 0.85;
        handle.rocketGroup.position.y +=
          (0.08 + Math.sin(elapsed * 3.2) * 0.03 - handle.rocketGroup.position.y) *
          Math.min(1, dt * 8);
      } else {
        // Idle: calm sinusoidal vertical float + slow Y-axis spin
        handle.rocketGroup.rotation.y += dt * 0.62;
        handle.rocketGroup.rotation.x +=
          (0.11 - handle.rocketGroup.rotation.x) * Math.min(1, dt * 5);
        handle.rocketGroup.position.x *= 0.9;
        handle.rocketGroup.position.y = Math.sin(elapsed * 2.1) * 0.075;
      }

      // Nozzle core glow & thruster flame cone
      const firing = currentPhase === 'igniting' || currentPhase === 'launching';
      handle.flameGroup.visible = firing;
      if (firing) {
        const flicker = 0.9 + Math.sin(elapsed * 65) * 0.16;
        const thrustScale = currentPhase === 'launching' ? 1.45 : 1.05;
        handle.flameGroup.scale.set(
          0.95 + Math.sin(elapsed * 50) * 0.08,
          thrustScale * flicker,
          0.95 + Math.cos(elapsed * 50) * 0.08,
        );
        handle.nozzleCoreMat.opacity = 0.95;
        handle.thrusterLight.intensity = currentPhase === 'launching' ? 3.2 : 2.4;
      } else if (isHovered) {
        handle.nozzleCoreMat.color.set('#F59E0B');
        handle.nozzleCoreMat.opacity = 0.58 + Math.sin(elapsed * 6) * 0.14;
        handle.thrusterLight.intensity = 1.25;
      } else {
        handle.nozzleCoreMat.opacity = 0.14;
        handle.thrusterLight.intensity = 0;
      }

      // Exhaust particles: active during ignition/liftoff, or soft frost drift on hover in Winter Mode
      const emitParticles = firing || (isWinter && isHovered);
      if (isWinter) {
        handle.particleMat.color.set(darkRef.current ? '#FAFAFA' : '#71717A');
      } else {
        handle.particleMat.color.set(firing ? '#FDE68A' : '#D4D4D8');
      }

      for (let i = 0; i < handle.particles.length; i++) {
        const p = handle.particles[i];
        if (!emitParticles) {
          p.mesh.visible = false;
          continue;
        }
        p.age += dt * (firing ? 1.55 : 0.72);
        if (p.age >= p.life) {
          p.age = 0;
        }
        const progress = p.age / p.life;
        const spread = firing ? 0.22 : 0.28;
        p.mesh.visible = true;
        p.mesh.position.set(
          handle.rocketGroup.position.x + p.vx * progress * spread * 6,
          handle.rocketGroup.position.y - 0.84 + p.vy * progress * (firing ? 0.65 : 0.42),
          p.vz * progress * spread * 6,
        );
        const s = Math.max(0.05, 1 - progress * 0.82);
        p.mesh.scale.setScalar(s);
        p.mesh.rotation.x += dt * 4.5;
        p.mesh.rotation.y += dt * 3.8;
      }

      handle.renderer.render(handle.scene, handle.camera);
      rafId = requestAnimationFrame(step);
    };

    const handleVisibility = () => {
      if (!document.hidden && shouldShowRef.current && rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      } else if (document.hidden && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafId = requestAnimationFrame(step);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [shouldShow, prefersReducedMotion, hovered]);

  const handleLaunch = () => {
    if (phase !== 'idle') return;

    if (prefersReducedMotion) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    const ignitingPhase = getNextRocketPhase(phase, 'launch', false);
    setPhase(ignitingPhase);

    if (ignitionTimerRef.current !== null) {
      window.clearTimeout(ignitionTimerRef.current);
    }
    if (launchTimerRef.current !== null) {
      window.clearTimeout(launchTimerRef.current);
    }

    // 1. Ignition (0-220ms) -> 2. Liftoff across viewport (220-950ms) synced with smooth scroll -> 3. Silent reset
    ignitionTimerRef.current = window.setTimeout(() => {
      setPhase((prev) => getNextRocketPhase(prev, 'ignition-complete', false));
      window.scrollTo({ top: 0, behavior: 'smooth' });

      launchTimerRef.current = window.setTimeout(() => {
        setPhase((prev) => getNextRocketPhase(prev, 'launch-complete', false));
        setHovered(false);
        setScrollYValue(window.scrollY);
      }, ROCKET_LAUNCH_MS);
    }, ROCKET_IGNITION_MS);
  };

  const isLaunching = phase === 'launching';

  return (
    <div
      data-testid="rocket-scroll-wrapper"
      aria-hidden={!shouldShow}
      className={`fixed right-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 sm:right-5 sm:bottom-5 ${
        shouldShow ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      style={{
        opacity: shouldShow ? (isLaunching ? 0.96 : 1) : 0,
        transform: isLaunching
          ? 'translate3d(0, -110vh, 0)'
          : shouldShow
            ? 'translate3d(0, 0, 0)'
            : 'translate3d(0, 18px, 0)',
        transition: isLaunching
          ? `transform ${ROCKET_LAUNCH_MS}ms cubic-bezier(0.45, 0, 0.2, 1)`
          : prefersReducedMotion
            ? 'none'
            : 'opacity 220ms ease-out, transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <button
        type="button"
        onClick={handleLaunch}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        tabIndex={shouldShow ? 0 : -1}
        aria-label="Launch back to top"
        title="Launch back to top"
        data-testid="scroll-to-top-button"
        data-rocket-phase={phase}
        data-winter-mode={isChristmasEnabled ? 'on' : 'off'}
        data-rocket-renderer={webglFailed ? 'fallback' : 'webgl'}
        className="relative flex h-[80px] w-[54px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] sm:h-[96px] sm:w-[64px]"
      >
        {webglFailed ? (
          <Rocket
            className="h-7 w-7 -rotate-45 text-[#18181B] transition-transform duration-150 hover:-translate-y-1 dark:text-[#FAFAFA]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        ) : (
          <canvas
            ref={canvasRef}
            width={64}
            height={96}
            aria-hidden="true"
            className="block h-full w-full bg-transparent"
          />
        )}
      </button>
    </div>
  );
}
