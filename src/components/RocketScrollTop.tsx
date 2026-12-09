'use client';

import { useEffect, useRef, useState } from 'react';
import { Rocket } from 'lucide-react';
import * as THREE from 'three';
import {
  ROCKET_IGNITION_MS,
  ROCKET_LAUNCH_MS,
  SCROLL_RESET_TOP_THRESHOLD,
  getRocketWrapperPresentation,
  transitionRocketState,
  type RocketScrollState,
} from '../lib/rocketScroll';
import { useChristmasTheme } from '../lib/seasonal';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';

interface LaunchPuff {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
}

interface CapsuleRocketSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  rocketGroup: THREE.Group;
  hullMat: THREE.MeshStandardMaterial;
  collarMat: THREE.MeshStandardMaterial;
  finMat: THREE.MeshStandardMaterial;
  finTrimMat: THREE.MeshStandardMaterial;
  portholeRimMat: THREE.MeshStandardMaterial;
  portholeGlassMat: THREE.MeshStandardMaterial;
  nozzleMat: THREE.MeshStandardMaterial;
  nozzleCoreMat: THREE.MeshBasicMaterial;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  flameGroup: THREE.Group;
  santaHatGroup: THREE.Group;
  santaHatTrimMat: THREE.MeshStandardMaterial;
  santaHatCapMat: THREE.MeshStandardMaterial;
  puffMat: THREE.MeshBasicMaterial;
  puffs: LaunchPuff[];
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  thrusterLight: THREE.PointLight;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

/**
 * Sculpted rounded delta fin prism (5-vertex profile, 16 triangles per fin).
 * Extends cleanly outward from the lower capsule hull so the silhouette
 * reads unmistakably as swept wings in both Light and Dark themes.
 */
function buildRoundedDeltaFinGeometry(): THREE.BufferGeometry {
  const t = 0.022;
  // 5-point softly swept rounded delta profile (X outward, Y vertical)
  const pts: ReadonlyArray<[number, number]> = [
    [0.0, 0.21], // 0: upper hull root
    [0.25, 0.04], // 1: gently curved leading shoulder
    [0.38, -0.17], // 2: rounded outer delta wingtip
    [0.29, -0.27], // 3: rounded lower tip curve
    [0.0, -0.16], // 4: lower hull root
  ];

  const positions = new Float32Array(pts.length * 2 * 3);
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    // +Z side (0..4)
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = t;
    // -Z side (5..9)
    const bi = (i + pts.length) * 3;
    positions[bi] = x;
    positions[bi + 1] = y;
    positions[bi + 2] = -t;
  }

  const indices: number[] = [
    // Front (+Z) fan: 3 tris
    0, 1, 2, 0, 2, 3, 0, 3, 4,
    // Back (-Z) fan: 3 tris
    5, 7, 6, 5, 8, 7, 5, 9, 8,
    // Outer perimeter bevel/side quads: 5 * 2 = 10 tris (total = 16 tris)
    0, 5, 6, 0, 6, 1,
    1, 6, 7, 1, 7, 2,
    2, 7, 8, 2, 8, 3,
    3, 8, 9, 3, 9, 4,
    4, 9, 5, 4, 5, 0,
  ];

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Crisp dark anodized leading-edge bevel rim hugging ONLY the outer edge of each delta fin (4 tris per fin).
 * Never covers the brushed platinum fin faces so wings read cleanly in both Light and Dark themes.
 */
function buildFinLeadingTrimGeometry(): THREE.BufferGeometry {
  const t = 0.026;
  const positions = new Float32Array([
    0.0, 0.22, t,
    0.262, 0.048, t,
    0.392, -0.175, t,
    0.0, 0.22, -t,
    0.262, 0.048, -t,
    0.392, -0.175, -t,
  ]);
  const indices = [
    // Upper swept bevel strip only
    0, 3, 4, 0, 4, 1,
    // Outer swept bevel strip only
    1, 4, 5, 1, 5, 2,
  ];
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function createCapsuleRocketScene(
  canvas: HTMLCanvasElement,
): CapsuleRocketSceneHandle | null {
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
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = false;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(
    Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.5),
  );

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 68 / 96, 0.1, 20);
  camera.position.set(0, 0.1, 4.48);
  camera.lookAt(0, 0.02, 0);

  // Studio neutral key + cool rim + balanced hemisphere fill
  const hemiLight = new THREE.HemisphereLight('#FFFFFF', '#3F3F46', 1.4);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFFDF8', 2.15);
  keyLight.position.set(2.4, 3.1, 2.9);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#E4E4E7', 1.75);
  rimLight.position.set(-2.6, 1.5, -1.6);
  scene.add(rimLight);

  const thrusterLight = new THREE.PointLight('#FBBF24', 0, 2.4, 1.8);
  thrusterLight.position.set(0, -0.82, 0.25);
  scene.add(thrusterLight);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const rocketGroup = new THREE.Group();
  scene.add(rocketGroup);

  // 1. Rounded retro-modern capsule fuselage (9 radial x 8 bands = 144 tris)
  const hullProfile = [
    new THREE.Vector2(0.001, 0.76),
    new THREE.Vector2(0.11, 0.74),
    new THREE.Vector2(0.22, 0.655),
    new THREE.Vector2(0.30, 0.495),
    new THREE.Vector2(0.355, 0.24),
    new THREE.Vector2(0.365, -0.04),
    new THREE.Vector2(0.33, -0.32),
    new THREE.Vector2(0.24, -0.48),
    new THREE.Vector2(0.16, -0.52),
  ];
  const hullGeo = new THREE.LatheGeometry(hullProfile, 9);
  hullGeo.computeVertexNormals();
  geometries.push(hullGeo);

  const hullMat = new THREE.MeshStandardMaterial({
    color: '#E4E4E7',
    metalness: 0.44,
    roughness: 0.34,
  });
  materials.push(hullMat);
  rocketGroup.add(new THREE.Mesh(hullGeo, hullMat));

  // 2. Crisp dark anodized waist/collar ring (9 radial x 2 bands = 36 tris)
  const collarProfile = [
    new THREE.Vector2(0.342, -0.255),
    new THREE.Vector2(0.376, -0.205),
    new THREE.Vector2(0.356, -0.155),
  ];
  const collarGeo = new THREE.LatheGeometry(collarProfile, 9);
  collarGeo.computeVertexNormals();
  geometries.push(collarGeo);

  const collarMat = new THREE.MeshStandardMaterial({
    color: '#1C1C21',
    metalness: 0.48,
    roughness: 0.58,
  });
  materials.push(collarMat);
  rocketGroup.add(new THREE.Mesh(collarGeo, collarMat));

  // 3. Three softly swept rounded delta fins in matte silver/platinum + dark bevel edge (48 + 18 = 66 tris)
  const finGeo = buildRoundedDeltaFinGeometry();
  const finTrimGeo = buildFinLeadingTrimGeometry();
  geometries.push(finGeo, finTrimGeo);

  const finMat = new THREE.MeshStandardMaterial({
    color: '#D4D4D8',
    metalness: 0.46,
    roughness: 0.38,
  });
  const finTrimMat = new THREE.MeshStandardMaterial({
    color: '#18181B',
    metalness: 0.35,
    roughness: 0.64,
    side: THREE.DoubleSide,
  });
  materials.push(finMat, finTrimMat);

  for (let i = 0; i < 3; i++) {
    const finHolder = new THREE.Group();
    finHolder.rotation.y = (i * Math.PI * 2) / 3 + Math.PI / 6;

    const finMesh = new THREE.Mesh(finGeo, finMat);
    finMesh.position.set(0.22, -0.34, 0);
    finHolder.add(finMesh);

    const trimMesh = new THREE.Mesh(finTrimGeo, finTrimMat);
    trimMesh.position.set(0.22, -0.34, 0);
    finHolder.add(trimMesh);

    rocketGroup.add(finHolder);
  }

  // 4. Delicate scaled-down porthole: bright platinum bezel + slate-blue/charcoal glass (64 + 8 = 72 tris)
  const portholeGroup = new THREE.Group();
  portholeGroup.position.set(0, 0.21, 0.348);
  portholeGroup.rotation.x = -0.14;
  rocketGroup.add(portholeGroup);

  const portholeRimGeo = new THREE.TorusGeometry(0.092, 0.017, 4, 8);
  geometries.push(portholeRimGeo);
  const portholeRimMat = new THREE.MeshStandardMaterial({
    color: '#FAFAFA',
    metalness: 0.7,
    roughness: 0.2,
  });
  materials.push(portholeRimMat);
  portholeGroup.add(new THREE.Mesh(portholeRimGeo, portholeRimMat));

  const portholeGlassGeo = new THREE.CircleGeometry(0.082, 8);
  geometries.push(portholeGlassGeo);
  const portholeGlassMat = new THREE.MeshStandardMaterial({
    color: '#263242',
    metalness: 0.34,
    roughness: 0.12,
  });
  materials.push(portholeGlassMat);
  const portholeGlass = new THREE.Mesh(portholeGlassGeo, portholeGlassMat);
  portholeGlass.position.z = 0.005;
  portholeGroup.add(portholeGlass);

  // 5. Compact tapered matte-dark thruster bell + subtle inner glow core (16 + 8 = 24 tris)
  const nozzleGeo = new THREE.CylinderGeometry(0.145, 0.205, 0.18, 8, 1, true);
  geometries.push(nozzleGeo);
  const nozzleMat = new THREE.MeshStandardMaterial({
    color: '#222228',
    metalness: 0.45,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  materials.push(nozzleMat);
  const nozzleMesh = new THREE.Mesh(nozzleGeo, nozzleMat);
  nozzleMesh.position.set(0, -0.59, 0);
  rocketGroup.add(nozzleMesh);

  const nozzleCoreGeo = new THREE.CircleGeometry(0.14, 8);
  geometries.push(nozzleCoreGeo);
  const nozzleCoreMat = new THREE.MeshBasicMaterial({
    color: '#FBBF24',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  materials.push(nozzleCoreMat);
  const nozzleCore = new THREE.Mesh(nozzleCoreGeo, nozzleCoreMat);
  nozzleCore.rotation.x = Math.PI / 2;
  nozzleCore.position.set(0, -0.635, 0);
  rocketGroup.add(nozzleCore);

  // 6. Sleek teardrop thruster flame (strictly launch/ignition only: 24 + 10 = 34 tris)
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, -0.67, 0);
  flameGroup.visible = false;
  rocketGroup.add(flameGroup);

  const flameOuterProfile = [
    new THREE.Vector2(0.01, -0.56),
    new THREE.Vector2(0.145, -0.22),
    new THREE.Vector2(0.115, 0.0),
  ];
  const flameOuterGeo = new THREE.LatheGeometry(flameOuterProfile, 6);
  geometries.push(flameOuterGeo);

  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: '#F59E0B',
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(flameOuterMat);
  flameGroup.add(new THREE.Mesh(flameOuterGeo, flameOuterMat));

  const flameInnerGeo = new THREE.ConeGeometry(0.075, 0.34, 5, 1, true);
  flameInnerGeo.rotateX(Math.PI);
  flameInnerGeo.translate(0, -0.17, 0);
  geometries.push(flameInnerGeo);

  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: '#FEF3C7',
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(flameInnerMat);
  flameGroup.add(new THREE.Mesh(flameInnerGeo, flameInnerMat));

  // 7. Winter Mode procedural low-poly 3D Santa hat parented directly to the nosecone dome
  // Cuff (56) + lower crimson cap (14) + drooped tip (14) + white pom-pom (20) = 104 tris
  const santaHatGroup = new THREE.Group();
  santaHatGroup.position.set(0.015, 0.65, 0.01);
  santaHatGroup.rotation.set(0.06, 0, -0.21); // ~12° jaunty studio tilt
  santaHatGroup.visible = false;
  rocketGroup.add(santaHatGroup);

  const santaHatTrimMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    metalness: 0.02,
    roughness: 0.92,
    emissive: '#E2E8F0',
    emissiveIntensity: 0.12,
  });
  const santaHatCapMat = new THREE.MeshStandardMaterial({
    color: '#991B1B',
    metalness: 0.04,
    roughness: 0.78,
  });
  materials.push(santaHatTrimMat, santaHatCapMat);

  // Fluffy matte-white fur cuff hugging the rounded capsule dome
  const hatCuffGeo = new THREE.TorusGeometry(0.205, 0.054, 4, 7);
  geometries.push(hatCuffGeo);
  const hatCuff = new THREE.Mesh(hatCuffGeo, santaHatTrimMat);
  hatCuff.rotation.x = Math.PI / 2;
  santaHatGroup.add(hatCuff);

  // Lower crimson cap segment rising out of the fur cuff
  const hatBaseGeo = new THREE.CylinderGeometry(0.086, 0.205, 0.24, 7, 1, true);
  geometries.push(hatBaseGeo);
  const hatBase = new THREE.Mesh(hatBaseGeo, santaHatCapMat);
  hatBase.position.set(0.015, 0.13, 0);
  hatBase.rotation.z = -0.14;
  santaHatGroup.add(hatBase);

  // Upper drooped crimson cap tip curving playfully to the right
  const hatTipGeo = new THREE.ConeGeometry(0.09, 0.22, 7, 1);
  geometries.push(hatTipGeo);
  const hatTip = new THREE.Mesh(hatTipGeo, santaHatCapMat);
  hatTip.position.set(0.11, 0.255, 0);
  hatTip.rotation.z = -1.02;
  santaHatGroup.add(hatTip);

  // Matte-white pom-pom perched at the drooped tip
  const hatPomGeo = new THREE.IcosahedronGeometry(0.058, 0);
  geometries.push(hatPomGeo);
  const hatPom = new THREE.Mesh(hatPomGeo, santaHatTrimMat);
  hatPom.position.set(0.215, 0.215, 0);
  santaHatGroup.add(hatPom);

  // 8. Miniature launch exhaust / Winter frost puffs (6 tetrahedra = 24 tris; zero dots when idle!)
  // Total scene geometry: 144 + 36 + 60 + 72 + 24 + 34 + 104 + 24 = 498 triangles (< 500 budget)
  const puffGeo = new THREE.TetrahedronGeometry(0.038, 0);
  geometries.push(puffGeo);

  const puffMat = new THREE.MeshBasicMaterial({
    color: '#F4F4F5',
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  materials.push(puffMat);

  const puffs: LaunchPuff[] = [];
  for (let i = 0; i < 6; i++) {
    const mesh = new THREE.Mesh(puffGeo, puffMat);
    mesh.visible = false;
    scene.add(mesh);
    puffs.push({
      mesh,
      age: (i / 6) * 0.4,
      life: 0.4,
      vx: ((i % 3) - 1) * 0.18,
      vy: -1.1 - (i % 2) * 0.3,
      vz: (((i + 1) % 3) - 1) * 0.12,
    });
  }

  return {
    renderer,
    scene,
    camera,
    rocketGroup,
    hullMat,
    collarMat,
    finMat,
    finTrimMat,
    portholeRimMat,
    portholeGlassMat,
    nozzleMat,
    nozzleCoreMat,
    flameOuterMat,
    flameInnerMat,
    flameGroup,
    santaHatGroup,
    santaHatTrimMat,
    santaHatCapMat,
    puffMat,
    puffs,
    hemiLight,
    keyLight,
    rimLight,
    thrusterLight,
    geometries,
    materials,
  };
}

function applyThemeToCapsuleRocket(
  handle: CapsuleRocketSceneHandle,
  isDark: boolean,
): void {
  if (isDark) {
    handle.hullMat.color.set('#E4E4E7');
    handle.hullMat.metalness = 0.44;
    handle.hullMat.roughness = 0.32;
    handle.collarMat.color.set('#1C1C21');
    handle.finMat.color.set('#D4D4D8');
    handle.finTrimMat.color.set('#18181B');
    handle.portholeRimMat.color.set('#FAFAFA');
    handle.portholeGlassMat.color.set('#28364A');
    handle.nozzleMat.color.set('#27272A');
    handle.santaHatTrimMat.color.set('#FFFFFF');
    handle.santaHatTrimMat.emissiveIntensity = 0.14;
    handle.santaHatCapMat.color.set('#991B1B');
    handle.hemiLight.intensity = 1.45;
    handle.keyLight.intensity = 2.15;
    handle.rimLight.intensity = 1.75;
  } else {
    handle.hullMat.color.set('#C4C4CC');
    handle.hullMat.metalness = 0.48;
    handle.hullMat.roughness = 0.36;
    handle.collarMat.color.set('#18181B');
    handle.finMat.color.set('#9E9EA8');
    handle.finTrimMat.color.set('#141417');
    handle.portholeRimMat.color.set('#F4F4F5');
    handle.portholeGlassMat.color.set('#1F2C3D');
    handle.nozzleMat.color.set('#18181B');
    handle.santaHatTrimMat.color.set('#FAFAFA');
    handle.santaHatTrimMat.emissiveIntensity = 0.05;
    handle.santaHatCapMat.color.set('#881318');
    handle.hemiLight.intensity = 1.38;
    handle.keyLight.intensity = 2.05;
    handle.rimLight.intensity = 1.85;
  }
}

function resetCapsuleRocketInternalPose(
  handle: CapsuleRocketSceneHandle,
  isHovered: boolean,
  isWinter: boolean,
): void {
  handle.rocketGroup.position.set(0, 0.02, 0);
  handle.rocketGroup.rotation.set(0.08, 0, 0);
  handle.flameGroup.visible = false;
  handle.flameGroup.scale.set(1, 1, 1);
  handle.santaHatGroup.visible = isWinter;
  handle.nozzleCoreMat.opacity = isHovered ? 0.48 : 0;
  handle.thrusterLight.intensity = isHovered ? 0.9 : 0;
  for (let i = 0; i < handle.puffs.length; i++) {
    const p = handle.puffs[i];
    p.mesh.visible = false;
    p.age = (i / handle.puffs.length) * p.life;
  }
}

function renderStaticCapsuleFrame(
  handle: CapsuleRocketSceneHandle,
  isHovered: boolean,
  isWinter: boolean,
): void {
  resetCapsuleRocketInternalPose(handle, isHovered, isWinter);
  handle.renderer.render(handle.scene, handle.camera);
}

/**
 * Live procedural Three.js 3D capsule studio rocket back-to-top button.
 * Compact Dieter Rams-inspired capsule with rounded dome, dark anodized waist,
 * three swept matte-platinum delta fins with dark bevel edges, delicate slate
 * porthole, Winter Mode snow cap + frost launch puffs, zero idle exhaust dots,
 * and a 5-state hidden-reset lifecycle that prevents any post-launch falling ghost.
 */
export default function RocketScrollTop() {
  const prefersReducedMotion = useSafeReducedMotion();
  const { isChristmasEnabled } = useChristmasTheme();

  const [isDark, setIsDark] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [rocketState, setRocketState] = useState<RocketScrollState>('hidden');
  const [webglFailed, setWebglFailed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneHandleRef = useRef<CapsuleRocketSceneHandle | null>(null);
  const ignitionTimerRef = useRef<number | null>(null);
  const launchTimerRef = useRef<number | null>(null);
  const resetRaf1Ref = useRef<number | null>(null);
  const resetRaf2Ref = useRef<number | null>(null);
  const modalOpenRef = useRef(false);

  const hoveredRef = useRef(hovered);
  const stateRef = useRef<RocketScrollState>(rocketState);
  const winterRef = useRef(isChristmasEnabled);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const darkRef = useRef(isDark);

  const presentation = getRocketWrapperPresentation(
    rocketState,
    prefersReducedMotion,
  );
  const shouldRenderLoopRef = useRef(presentation.shouldRenderLoop);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  useEffect(() => {
    stateRef.current = rocketState;
  }, [rocketState]);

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
    shouldRenderLoopRef.current = presentation.shouldRenderLoop;
  }, [presentation.shouldRenderLoop]);

  // Observe scroll position and feed the 5-state machine cleanly
  useEffect(() => {
    const syncScroll = () => {
      const y = window.scrollY;
      setRocketState((prev) =>
        transitionRocketState(
          prev,
          { type: 'scroll', scrollY: y, modalOpen: modalOpenRef.current },
          reducedMotionRef.current,
        ),
      );
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, []);

  // Observe Light/Dark theme class and open modal dialogs
  useEffect(() => {
    const syncThemeAndModals = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
      const open = document.querySelector('[role="dialog"]') !== null;
      modalOpenRef.current = open;
      setRocketState((prev) =>
        transitionRocketState(
          prev,
          { type: 'scroll', scrollY: window.scrollY, modalOpen: open },
          reducedMotionRef.current,
        ),
      );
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

  // Commit invisible 'resetting' state across two rAF frames before transitioning to 'hidden'
  useEffect(() => {
    if (rocketState !== 'resetting') return;

    const handle = sceneHandleRef.current;
    if (handle) {
      resetCapsuleRocketInternalPose(handle, false, winterRef.current);
      handle.renderer.render(handle.scene, handle.camera);
    }

    resetRaf1Ref.current = requestAnimationFrame(() => {
      resetRaf1Ref.current = null;
      resetRaf2Ref.current = requestAnimationFrame(() => {
        resetRaf2Ref.current = null;
        setHovered(false);
        setRocketState((prev) =>
          transitionRocketState(
            prev,
            {
              type: 'reset-committed',
              scrollY:
                window.scrollY <= SCROLL_RESET_TOP_THRESHOLD
                  ? 0
                  : window.scrollY,
              modalOpen: modalOpenRef.current,
            },
            reducedMotionRef.current,
          ),
        );
      });
    });

    return () => {
      if (resetRaf1Ref.current !== null) {
        cancelAnimationFrame(resetRaf1Ref.current);
        resetRaf1Ref.current = null;
      }
      if (resetRaf2Ref.current !== null) {
        cancelAnimationFrame(resetRaf2Ref.current);
        resetRaf2Ref.current = null;
      }
    };
  }, [rocketState]);

  // Clear pending liftoff timers on unmount
  useEffect(() => {
    return () => {
      if (ignitionTimerRef.current !== null) {
        window.clearTimeout(ignitionTimerRef.current);
      }
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
      if (resetRaf1Ref.current !== null) {
        cancelAnimationFrame(resetRaf1Ref.current);
      }
      if (resetRaf2Ref.current !== null) {
        cancelAnimationFrame(resetRaf2Ref.current);
      }
    };
  }, []);

  // Initialize isolated Three.js canvas once and manage disposal cleanly
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handle = createCapsuleRocketScene(canvas);
    if (!handle) {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    sceneHandleRef.current = handle;

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(Math.round(rect.width), 58);
      const h = Math.max(Math.round(rect.height), 82);
      handle.camera.aspect = w / h;
      handle.camera.updateProjectionMatrix();
      handle.renderer.setSize(w, h, false);
    };

    syncCanvasSize();
    applyThemeToCapsuleRocket(handle, darkRef.current);
    renderStaticCapsuleFrame(handle, hoveredRef.current, winterRef.current);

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

  // Sync theme / Winter Mode updates immediately
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle) return;
    applyThemeToCapsuleRocket(handle, isDark);
    handle.santaHatGroup.visible = isChristmasEnabled;
    if (presentation.shouldRenderLoop) {
      handle.renderer.render(handle.scene, handle.camera);
    }
  }, [isDark, isChristmasEnabled, presentation.shouldRenderLoop]);

  // Run rAF strictly only while visible/igniting/launching and motion is allowed
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle || !presentation.shouldRenderLoop) return;

    if (prefersReducedMotion) {
      renderStaticCapsuleFrame(handle, hoveredRef.current, winterRef.current);
      return;
    }

    let rafId: number | null = null;
    let lastTime = performance.now();
    let elapsed = 0;

    const step = (now: number) => {
      rafId = null;
      if (!shouldRenderLoopRef.current || document.hidden) return;

      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;
      elapsed += dt;

      const currentState = stateRef.current;
      const isHovered = hoveredRef.current;
      const isWinter = winterRef.current;

      handle.santaHatGroup.visible = isWinter;

      if (currentState === 'igniting') {
        const jitterX = Math.sin(elapsed * 72) * 0.026;
        const jitterZ = Math.cos(elapsed * 60) * 0.02;
        handle.rocketGroup.position.set(jitterX, -0.09, jitterZ);
        handle.rocketGroup.rotation.y +=
          (0 - handle.rocketGroup.rotation.y) * Math.min(1, dt * 14);
        handle.rocketGroup.rotation.x +=
          (0.04 - handle.rocketGroup.rotation.x) * Math.min(1, dt * 12);
      } else if (currentState === 'launching') {
        handle.rocketGroup.position.x *= 0.85;
        handle.rocketGroup.position.y +=
          (0.07 - handle.rocketGroup.position.y) * Math.min(1, dt * 10);
        handle.rocketGroup.position.z = 0;
        handle.rocketGroup.rotation.y +=
          (0 - handle.rocketGroup.rotation.y) * Math.min(1, dt * 14);
        handle.rocketGroup.rotation.x +=
          (0.02 - handle.rocketGroup.rotation.x) * Math.min(1, dt * 10);
      } else if (isHovered) {
        const targetRotY =
          Math.round(handle.rocketGroup.rotation.y / (Math.PI * 2)) *
          (Math.PI * 2);
        handle.rocketGroup.rotation.y +=
          (targetRotY - handle.rocketGroup.rotation.y) * Math.min(1, dt * 9);
        handle.rocketGroup.rotation.x +=
          (0.06 - handle.rocketGroup.rotation.x) * Math.min(1, dt * 8);
        handle.rocketGroup.position.x *= 0.85;
        handle.rocketGroup.position.y +=
          (0.06 +
            Math.sin(elapsed * 2.8) * 0.025 -
            handle.rocketGroup.position.y) *
          Math.min(1, dt * 8);
      } else {
        // Calm studio bob + gentle turn
        handle.rocketGroup.rotation.y += dt * 0.52;
        handle.rocketGroup.rotation.x +=
          (0.09 - handle.rocketGroup.rotation.x) * Math.min(1, dt * 5);
        handle.rocketGroup.position.x *= 0.9;
        handle.rocketGroup.position.y = Math.sin(elapsed * 1.9) * 0.06;
      }

      // Nozzle inner glow (hover & launch) and sleek teardrop flame (launch only)
      const firing =
        currentState === 'igniting' || currentState === 'launching';
      handle.flameGroup.visible = firing;

      if (firing) {
        const flicker = 0.92 + Math.sin(elapsed * 62) * 0.14;
        const thrustScale = currentState === 'launching' ? 1.38 : 1.0;
        handle.flameGroup.scale.set(
          0.95 + Math.sin(elapsed * 48) * 0.06,
          thrustScale * flicker,
          0.95 + Math.cos(elapsed * 48) * 0.06,
        );
        handle.nozzleCoreMat.color.set('#FEF3C7');
        handle.nozzleCoreMat.opacity = 0.95;
        handle.thrusterLight.intensity =
          currentState === 'launching' ? 2.8 : 2.1;
      } else if (isHovered) {
        handle.nozzleCoreMat.color.set('#FBBF24');
        handle.nozzleCoreMat.opacity = 0.44 + Math.sin(elapsed * 5) * 0.1;
        handle.thrusterLight.intensity = 1.05;
      } else {
        // Completely clean idle: zero glow bleed and zero floating dots
        handle.nozzleCoreMat.opacity = 0;
        handle.thrusterLight.intensity = 0;
      }

      // Miniature exhaust / Winter frost puffs: STRICTLY on ignition & launch only
      if (isWinter) {
        handle.puffMat.color.set(darkRef.current ? '#FFFFFF' : '#CBD5E1');
      } else {
        handle.puffMat.color.set('#FEF3C7');
      }

      for (let i = 0; i < handle.puffs.length; i++) {
        const p = handle.puffs[i];
        if (!firing) {
          p.mesh.visible = false;
          continue;
        }
        p.age += dt * 1.65;
        if (p.age >= p.life) {
          p.age = 0;
        }
        const progress = p.age / p.life;
        p.mesh.visible = true;
        p.mesh.position.set(
          handle.rocketGroup.position.x + p.vx * progress * 1.15,
          handle.rocketGroup.position.y - 0.72 + p.vy * progress * 0.62,
          p.vz * progress * 1.15,
        );
        const s = Math.max(0.08, 1 - progress * 0.8);
        p.mesh.scale.setScalar(s);
        p.mesh.rotation.x += dt * 4.2;
        p.mesh.rotation.y += dt * 3.5;
      }

      handle.renderer.render(handle.scene, handle.camera);
      rafId = requestAnimationFrame(step);
    };

    const handleVisibility = () => {
      if (!document.hidden && shouldRenderLoopRef.current && rafId === null) {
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
  }, [presentation.shouldRenderLoop, prefersReducedMotion, hovered]);

  const handleLaunch = () => {
    if (rocketState !== 'visible') return;

    if (prefersReducedMotion) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      setRocketState((prev) =>
        transitionRocketState(prev, { type: 'click' }, true),
      );
      return;
    }

    setRocketState((prev) =>
      transitionRocketState(prev, { type: 'click' }, false),
    );

    if (ignitionTimerRef.current !== null) {
      window.clearTimeout(ignitionTimerRef.current);
    }
    if (launchTimerRef.current !== null) {
      window.clearTimeout(launchTimerRef.current);
    }

    // 1. Ignition dip -> 2. Smooth upward flight past -115vh + fade to 0 -> 3. Hidden invisible reset
    ignitionTimerRef.current = window.setTimeout(() => {
      ignitionTimerRef.current = null;
      setRocketState((prev) =>
        transitionRocketState(prev, { type: 'ignition-complete' }, false),
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });

      launchTimerRef.current = window.setTimeout(() => {
        launchTimerRef.current = null;
        setRocketState((prev) =>
          transitionRocketState(prev, { type: 'launch-complete' }, false),
        );
      }, ROCKET_LAUNCH_MS);
    }, ROCKET_IGNITION_MS);
  };

  const isInteractive = rocketState === 'visible';

  return (
    <div
      data-testid="rocket-scroll-wrapper"
      data-rocket-state={rocketState}
      aria-hidden={!isInteractive}
      className="fixed right-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 sm:right-5 sm:bottom-5"
      style={{
        visibility: presentation.visibility,
        opacity: presentation.opacity,
        pointerEvents: presentation.pointerEvents,
        transform: presentation.transform,
        transition: presentation.transition,
      }}
    >
      <button
        type="button"
        onClick={handleLaunch}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        tabIndex={isInteractive ? 0 : -1}
        aria-label="Launch back to top"
        title="Launch back to top"
        data-testid="scroll-to-top-button"
        data-rocket-phase={rocketState}
        data-winter-mode={isChristmasEnabled ? 'on' : 'off'}
        data-winter-hat={isChristmasEnabled ? 'santa-3d' : 'none'}
        data-rocket-renderer={webglFailed ? 'fallback' : 'webgl'}
        className="relative flex h-[82px] w-[58px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] sm:h-[96px] sm:w-[68px]"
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
            width={68}
            height={96}
            aria-hidden="true"
            className="block h-full w-full bg-transparent"
          />
        )}
      </button>
    </div>
  );
}
