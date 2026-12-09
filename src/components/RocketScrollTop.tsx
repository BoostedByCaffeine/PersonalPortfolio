'use client';

import { useEffect, useRef, useState } from 'react';
import { Rocket } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ROCKET_IGNITION_MS,
  ROCKET_LAUNCH_MS,
  SCROLL_RESET_TOP_THRESHOLD,
  computeRocketIdlePose,
  getRocketWrapperPresentation,
  transitionRocketState,
  type RocketScrollState,
} from '../lib/rocketScroll';
import { useChristmasTheme } from '../lib/seasonal';
import {
  WORKBENCH_ACTIVITY_EVENT,
  type WorkbenchActivityDetail,
} from '../lib/telemetry';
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
  envRT: THREE.WebGLRenderTarget | null;
  rocketGroup: THREE.Group;
  hullMat: THREE.MeshStandardMaterial;
  noseCapMat: THREE.MeshStandardMaterial;
  collarMat: THREE.MeshStandardMaterial;
  finMat: THREE.MeshStandardMaterial;
  finTrimMat: THREE.MeshStandardMaterial;
  portholeRimMat: THREE.MeshStandardMaterial;
  portholeGlassMat: THREE.MeshStandardMaterial;
  cockpitGlowMat: THREE.MeshBasicMaterial;
  nozzleMat: THREE.MeshStandardMaterial;
  nozzleCoreMat: THREE.MeshBasicMaterial;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  flameGroup: THREE.Group;
  nozzleGroup: THREE.Group;
  santaHatGroup: THREE.Group;
  santaHatTailPivot: THREE.Group;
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
 * Sculpted 3D airfoil-cross-section swept delta fin (60 triangles per fin).
 * Uses a thick cambered spine tapering cleanly toward curved leading and trailing edges
 * so studio reflections glide smoothly across each fin face.
 */
function buildSculptedAirfoilFinGeometry(): THREE.BufferGeometry {
  // Swept perimeter points in XY (X outward from hull, Y vertical) + half-thickness Z
  const contour: ReadonlyArray<[number, number, number]> = [
    [0.0, 0.23, 0.024], // 0: upper hull root
    [0.14, 0.14, 0.020], // 1: upper swept shoulder
    [0.29, 0.00, 0.015], // 2: mid leading arc
    [0.40, -0.17, 0.010], // 3: outer wingtip top
    [0.39, -0.24, 0.010], // 4: outer wingtip bottom
    [0.27, -0.28, 0.014], // 5: lower sweep tip
    [0.12, -0.21, 0.018], // 6: inner trailing edge
    [0.0, -0.17, 0.022], // 7: lower hull root
  ];
  // Raised center camber vertex for smooth 3D airfoil volume on +Z and -Z faces
  const centerX = 0.16;
  const centerY = -0.06;
  const centerZ = 0.036;

  const n = contour.length;
  // Vertices: 0..n-1 (+Z ring), n..2n-1 (-Z ring), 2n (+Z center), 2n+1 (-Z center)
  const positions = new Float32Array((n * 2 + 2) * 3);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = contour[i];
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    const bi = (i + n) * 3;
    positions[bi] = x;
    positions[bi + 1] = y;
    positions[bi + 2] = -z;
  }
  const frontCenter = n * 2;
  const backCenter = n * 2 + 1;
  positions[frontCenter * 3] = centerX;
  positions[frontCenter * 3 + 1] = centerY;
  positions[frontCenter * 3 + 2] = centerZ;
  positions[backCenter * 3] = centerX;
  positions[backCenter * 3 + 1] = centerY;
  positions[backCenter * 3 + 2] = -centerZ;

  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    // +Z cambered fan (counter-clockwise outward)
    indices.push(frontCenter, next, i);
    // -Z cambered fan (counter-clockwise outward when viewed from -Z)
    indices.push(backCenter, n + i, n + next);
    // Outer beveled edge quad bridging +Z ring to -Z ring
    indices.push(i, next, n + next);
    indices.push(i, n + next, n + i);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Smooth multi-ring curved crimson Santa hat fabric cone following a quadratic droop spine
 * (14 radial segments x 7 rings = 196 tris — zero hard kinks or 7-sided faceting).
 */
function buildCurvedSantaHatGeometry(): {
  geometry: THREE.BufferGeometry;
  tipPosition: THREE.Vector3;
} {
  const radialSegs = 14;
  const spine = [
    { pos: new THREE.Vector3(0.0, 0.0, 0.0), r: 0.202, tiltZ: -0.06 },
    { pos: new THREE.Vector3(0.016, 0.09, 0.0), r: 0.168, tiltZ: -0.18 },
    { pos: new THREE.Vector3(0.044, 0.18, 0.0), r: 0.132, tiltZ: -0.38 },
    { pos: new THREE.Vector3(0.088, 0.255, 0.0), r: 0.095, tiltZ: -0.68 },
    { pos: new THREE.Vector3(0.145, 0.295, 0.0), r: 0.064, tiltZ: -1.08 },
    { pos: new THREE.Vector3(0.205, 0.285, 0.0), r: 0.036, tiltZ: -1.55 },
    { pos: new THREE.Vector3(0.248, 0.242, 0.0), r: 0.016, tiltZ: -2.02 },
    { pos: new THREE.Vector3(0.264, 0.212, 0.0), r: 0.002, tiltZ: -2.25 },
  ];

  const ringCount = spine.length;
  const positions = new Float32Array(ringCount * (radialSegs + 1) * 3);
  const indices: number[] = [];

  for (let ring = 0; ring < ringCount; ring++) {
    const { pos, r, tiltZ } = spine[ring];
    const cosT = Math.cos(tiltZ);
    const sinT = Math.sin(tiltZ);
    for (let s = 0; s <= radialSegs; s++) {
      const theta = (s / radialSegs) * Math.PI * 2;
      const lx = Math.cos(theta) * r;
      const lz = Math.sin(theta) * r;
      // Rotate ring plane cleanly along the drooping hat spine
      const rx = lx * cosT;
      const ry = lx * sinT;
      const vi = (ring * (radialSegs + 1) + s) * 3;
      positions[vi] = pos.x + rx;
      positions[vi + 1] = pos.y + ry;
      positions[vi + 2] = pos.z + lz;
    }
  }

  for (let ring = 0; ring < ringCount - 1; ring++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = ring * (radialSegs + 1) + s;
      const b = a + 1;
      const c = (ring + 1) * (radialSegs + 1) + s;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return {
    geometry,
    tipPosition: spine[spine.length - 1].pos.clone(),
  };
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
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    });
  } catch {
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = false;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(
    Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.0),
  );

  const scene = new THREE.Scene();

  // Compact studio PMREM RoomEnvironment so brushed platinum, chrome rim & convex glass gleam
  let envRT: THREE.WebGLRenderTarget | null = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envRT = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmrem.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.85;
  } catch {
    envRT = null;
  }

  const camera = new THREE.PerspectiveCamera(34, 68 / 96, 0.1, 20);
  camera.position.set(0, 0.08, 4.55);
  camera.lookAt(0, 0.02, 0);

  // Studio neutral key + crisp back-rim + balanced hemisphere fill
  const hemiLight = new THREE.HemisphereLight('#FFFFFF', '#3F3F46', 1.25);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFFDF8', 2.25);
  keyLight.position.set(2.5, 3.2, 3.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#E4E4E7', 1.9);
  rimLight.position.set(-2.7, 1.6, -1.7);
  scene.add(rimLight);

  const thrusterLight = new THREE.PointLight('#FBBF24', 0, 2.6, 1.7);
  thrusterLight.position.set(0, -0.84, 0.25);
  scene.add(thrusterLight);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const rocketGroup = new THREE.Group();
  scene.add(rocketGroup);

  // 1. Silky 28-segment sculpted Dieter Rams capsule fuselage with subtle machined seam grooves
  const hullProfile = [
    new THREE.Vector2(0.001, 0.785),
    new THREE.Vector2(0.036, 0.778),
    new THREE.Vector2(0.052, 0.758),
    new THREE.Vector2(0.115, 0.732),
    new THREE.Vector2(0.195, 0.668),
    new THREE.Vector2(0.268, 0.562),
    new THREE.Vector2(0.314, 0.445),
    new THREE.Vector2(0.348, 0.285),
    new THREE.Vector2(0.366, 0.095),
    new THREE.Vector2(0.368, -0.075),
    new THREE.Vector2(0.348, -0.235),
    new THREE.Vector2(0.305, -0.375),
    new THREE.Vector2(0.238, -0.478),
    new THREE.Vector2(0.172, -0.525),
    new THREE.Vector2(0.138, -0.532),
  ];
  const hullGeo = new THREE.LatheGeometry(hullProfile, 28);
  hullGeo.computeVertexNormals();
  geometries.push(hullGeo);

  const hullMat = new THREE.MeshStandardMaterial({
    color: '#EAEAEF',
    metalness: 0.62,
    roughness: 0.26,
  });
  materials.push(hullMat);
  rocketGroup.add(new THREE.Mesh(hullGeo, hullMat));

  // Machined polished chrome nosecone tip finial cap
  const noseCapProfile = [
    new THREE.Vector2(0.001, 0.845),
    new THREE.Vector2(0.016, 0.835),
    new THREE.Vector2(0.028, 0.798),
    new THREE.Vector2(0.056, 0.758),
  ];
  const noseCapGeo = new THREE.LatheGeometry(noseCapProfile, 20);
  noseCapGeo.computeVertexNormals();
  geometries.push(noseCapGeo);

  const noseCapMat = new THREE.MeshStandardMaterial({
    color: '#FAFAFA',
    metalness: 0.86,
    roughness: 0.16,
  });
  materials.push(noseCapMat);
  rocketGroup.add(new THREE.Mesh(noseCapGeo, noseCapMat));

  // 2. Crisp dark anodized waist collar + upper panel-seam accent band (28 radial segments)
  const collarProfile = [
    new THREE.Vector2(0.336, -0.272),
    new THREE.Vector2(0.376, -0.232),
    new THREE.Vector2(0.378, -0.182),
    new THREE.Vector2(0.356, -0.148),
  ];
  const collarGeo = new THREE.LatheGeometry(collarProfile, 28);
  collarGeo.computeVertexNormals();
  geometries.push(collarGeo);

  const upperSeamGeo = new THREE.TorusGeometry(0.313, 0.0075, 8, 28);
  geometries.push(upperSeamGeo);

  const collarMat = new THREE.MeshStandardMaterial({
    color: '#1A1A20',
    metalness: 0.56,
    roughness: 0.44,
  });
  materials.push(collarMat);
  rocketGroup.add(new THREE.Mesh(collarGeo, collarMat));

  const upperSeam = new THREE.Mesh(upperSeamGeo, collarMat);
  upperSeam.rotation.x = Math.PI / 2;
  upperSeam.position.y = 0.445;
  rocketGroup.add(upperSeam);

  // 3. Three sculpted airfoil swept fins with root fairings & sleek wingtip pods
  const finGeo = buildSculptedAirfoilFinGeometry();
  const rootFairingGeo = new THREE.CylinderGeometry(0.018, 0.03, 0.26, 8);
  const wingtipPodGeo = new THREE.CapsuleGeometry(0.02, 0.08, 4, 10);
  geometries.push(finGeo, rootFairingGeo, wingtipPodGeo);

  const finMat = new THREE.MeshStandardMaterial({
    color: '#D8D8E0',
    metalness: 0.64,
    roughness: 0.28,
  });
  const finTrimMat = new THREE.MeshStandardMaterial({
    color: '#18181D',
    metalness: 0.58,
    roughness: 0.42,
  });
  materials.push(finMat, finTrimMat);

  for (let i = 0; i < 3; i++) {
    const finHolder = new THREE.Group();
    finHolder.rotation.y = (i * Math.PI * 2) / 3 + Math.PI / 6;

    const finMesh = new THREE.Mesh(finGeo, finMat);
    finMesh.position.set(0.215, -0.34, 0);
    finHolder.add(finMesh);

    // Subtle dark anodized root fillet fairing along the hull seam
    const fairing = new THREE.Mesh(rootFairingGeo, finTrimMat);
    fairing.position.set(0.295, -0.30, 0);
    fairing.rotation.z = 0.28;
    finHolder.add(fairing);

    // Aerodynamic brushed wingtip thruster pod
    const pod = new THREE.Mesh(wingtipPodGeo, finTrimMat);
    pod.position.set(0.60, -0.54, 0);
    pod.rotation.z = -0.14;
    finHolder.add(pod);

    rocketGroup.add(finHolder);
  }

  // 4. Circular machined porthole: bright chrome bezel + inner gasket + convex glass dome + cockpit glow
  const portholeGroup = new THREE.Group();
  portholeGroup.position.set(0, 0.205, 0.346);
  portholeGroup.rotation.x = -0.14;
  rocketGroup.add(portholeGroup);

  const portholeRimGeo = new THREE.TorusGeometry(0.096, 0.016, 8, 24);
  const portholeGasketGeo = new THREE.TorusGeometry(0.083, 0.007, 6, 20);
  // Gently convex glass lens (aperture radius 0.084, dome bulge 0.018 => R=0.205, theta=0.422 rad)
  const portholeGlassGeo = new THREE.SphereGeometry(
    0.205,
    20,
    8,
    0,
    Math.PI * 2,
    0,
    0.422,
  );
  const cockpitGlowGeo = new THREE.CircleGeometry(0.078, 16);
  geometries.push(
    portholeRimGeo,
    portholeGasketGeo,
    portholeGlassGeo,
    cockpitGlowGeo,
  );

  const portholeRimMat = new THREE.MeshStandardMaterial({
    color: '#FAFAFA',
    metalness: 0.86,
    roughness: 0.14,
  });
  const portholeGlassMat = new THREE.MeshStandardMaterial({
    color: '#1E2D40',
    metalness: 0.22,
    roughness: 0.06,
    transparent: true,
    opacity: 0.84,
  });
  const cockpitGlowMat = new THREE.MeshBasicMaterial({
    color: '#93C5FD',
    transparent: true,
    opacity: 0.22,
  });
  materials.push(portholeRimMat, portholeGlassMat, cockpitGlowMat);

  portholeGroup.add(new THREE.Mesh(portholeRimGeo, portholeRimMat));

  const gasketMesh = new THREE.Mesh(portholeGasketGeo, collarMat);
  gasketMesh.position.z = 0.006;
  portholeGroup.add(gasketMesh);

  const cockpitGlow = new THREE.Mesh(cockpitGlowGeo, cockpitGlowMat);
  cockpitGlow.position.z = -0.004;
  portholeGroup.add(cockpitGlow);

  const portholeGlass = new THREE.Mesh(portholeGlassGeo, portholeGlassMat);
  portholeGlass.rotation.x = Math.PI / 2;
  portholeGlass.position.z = -0.184;
  portholeGroup.add(portholeGlass);

  // 5. Ribbed parabolic gimbaled thruster bell + recessed warm combustion core
  const nozzleGroup = new THREE.Group();
  nozzleGroup.position.set(0, -0.52, 0);
  rocketGroup.add(nozzleGroup);

  const nozzleProfile = [
    new THREE.Vector2(0.135, 0.0),
    new THREE.Vector2(0.125, -0.032),
    new THREE.Vector2(0.158, -0.068),
    new THREE.Vector2(0.168, -0.078), // cooling rib 1
    new THREE.Vector2(0.162, -0.088),
    new THREE.Vector2(0.194, -0.145),
    new THREE.Vector2(0.208, -0.156), // cooling rib 2
    new THREE.Vector2(0.204, -0.185),
  ];
  const nozzleGeo = new THREE.LatheGeometry(nozzleProfile, 24);
  nozzleGeo.computeVertexNormals();
  geometries.push(nozzleGeo);

  const nozzleMat = new THREE.MeshStandardMaterial({
    color: '#222229',
    metalness: 0.66,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });
  materials.push(nozzleMat);
  nozzleGroup.add(new THREE.Mesh(nozzleGeo, nozzleMat));

  const nozzleCoreGeo = new THREE.CircleGeometry(0.142, 16);
  geometries.push(nozzleCoreGeo);
  const nozzleCoreMat = new THREE.MeshBasicMaterial({
    color: '#FBBF24',
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
  });
  materials.push(nozzleCoreMat);
  const nozzleCore = new THREE.Mesh(nozzleCoreGeo, nozzleCoreMat);
  nozzleCore.rotation.x = Math.PI / 2;
  nozzleCore.position.set(0, -0.125, 0);
  nozzleGroup.add(nozzleCore);

  // 6. Two-layer sculpted teardrop thruster flame (compact pilot flame on hover, full thrust on liftoff)
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, -0.17, 0);
  flameGroup.visible = false;
  nozzleGroup.add(flameGroup);

  const flameOuterProfile = [
    new THREE.Vector2(0.008, -0.58),
    new THREE.Vector2(0.115, -0.34),
    new THREE.Vector2(0.148, -0.15),
    new THREE.Vector2(0.115, 0.0),
  ];
  const flameOuterGeo = new THREE.LatheGeometry(flameOuterProfile, 12);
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

  const flameInnerGeo = new THREE.ConeGeometry(0.075, 0.36, 10, 1, true);
  flameInnerGeo.rotateX(Math.PI);
  flameInnerGeo.translate(0, -0.18, 0);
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

  // 7. Winter Mode smooth curved 3D Santa hat parented cleanly to the nosecone dome
  const santaHatGroup = new THREE.Group();
  santaHatGroup.position.set(0.014, 0.655, 0.01);
  santaHatGroup.rotation.set(0.06, 0, -0.19);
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

  // Plush rounded white fur cuff
  const hatCuffGeo = new THREE.TorusGeometry(0.202, 0.052, 10, 20);
  geometries.push(hatCuffGeo);
  const hatCuff = new THREE.Mesh(hatCuffGeo, santaHatTrimMat);
  hatCuff.rotation.x = Math.PI / 2;
  santaHatGroup.add(hatCuff);

  // Secondary sway pivot for smooth curved cap body & spherical pom-pom
  const santaHatTailPivot = new THREE.Group();
  santaHatGroup.add(santaHatTailPivot);

  const { geometry: hatBodyGeo, tipPosition } = buildCurvedSantaHatGeometry();
  geometries.push(hatBodyGeo);
  santaHatTailPivot.add(new THREE.Mesh(hatBodyGeo, santaHatCapMat));

  const hatPomGeo = new THREE.SphereGeometry(0.06, 14, 10);
  geometries.push(hatPomGeo);
  const hatPom = new THREE.Mesh(hatPomGeo, santaHatTrimMat);
  hatPom.position.copy(tipPosition);
  santaHatTailPivot.add(hatPom);

  // 8. Miniature launch exhaust / Winter frost puffs (8 octahedra; strictly ignition/launch only)
  const puffGeo = new THREE.OctahedronGeometry(0.04, 0);
  geometries.push(puffGeo);

  const puffMat = new THREE.MeshBasicMaterial({
    color: '#F4F4F5',
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  materials.push(puffMat);

  const puffs: LaunchPuff[] = [];
  for (let i = 0; i < 8; i++) {
    const mesh = new THREE.Mesh(puffGeo, puffMat);
    mesh.visible = false;
    scene.add(mesh);
    puffs.push({
      mesh,
      age: (i / 8) * 0.42,
      life: 0.42,
      vx: ((i % 3) - 1) * 0.19,
      vy: -1.12 - (i % 2) * 0.32,
      vz: (((i + 1) % 3) - 1) * 0.13,
    });
  }

  return {
    renderer,
    scene,
    camera,
    envRT,
    rocketGroup,
    hullMat,
    noseCapMat,
    collarMat,
    finMat,
    finTrimMat,
    portholeRimMat,
    portholeGlassMat,
    cockpitGlowMat,
    nozzleMat,
    nozzleCoreMat,
    flameOuterMat,
    flameInnerMat,
    flameGroup,
    nozzleGroup,
    santaHatGroup,
    santaHatTailPivot,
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
    handle.hullMat.color.set('#EAEAEF');
    handle.hullMat.metalness = 0.62;
    handle.hullMat.roughness = 0.24;
    handle.noseCapMat.color.set('#FAFAFA');
    handle.collarMat.color.set('#1C1C22');
    handle.finMat.color.set('#D8D8E0');
    handle.finTrimMat.color.set('#18181D');
    handle.portholeRimMat.color.set('#FAFAFA');
    handle.portholeGlassMat.color.set('#1E2E42');
    handle.nozzleMat.color.set('#27272E');
    handle.santaHatTrimMat.color.set('#FFFFFF');
    handle.santaHatTrimMat.emissiveIntensity = 0.14;
    handle.santaHatCapMat.color.set('#991B1B');
    handle.hemiLight.intensity = 1.3;
    handle.keyLight.intensity = 2.25;
    handle.rimLight.intensity = 1.9;
    handle.scene.environmentIntensity = 0.88;
  } else {
    handle.hullMat.color.set('#C8C8D2');
    handle.hullMat.metalness = 0.66;
    handle.hullMat.roughness = 0.28;
    handle.noseCapMat.color.set('#F4F4F6');
    handle.collarMat.color.set('#18181B');
    handle.finMat.color.set('#A4A4B0');
    handle.finTrimMat.color.set('#141418');
    handle.portholeRimMat.color.set('#F4F4F5');
    handle.portholeGlassMat.color.set('#1B2838');
    handle.nozzleMat.color.set('#18181D');
    handle.santaHatTrimMat.color.set('#FAFAFA');
    handle.santaHatTrimMat.emissiveIntensity = 0.05;
    handle.santaHatCapMat.color.set('#881318');
    handle.hemiLight.intensity = 1.2;
    handle.keyLight.intensity = 2.1;
    handle.rimLight.intensity = 1.95;
    handle.scene.environmentIntensity = 0.78;
  }
}

function resetCapsuleRocketInternalPose(
  handle: CapsuleRocketSceneHandle,
  isHovered: boolean,
  isWinter: boolean,
): void {
  handle.rocketGroup.position.set(0, 0.02, 0);
  handle.rocketGroup.rotation.set(0.08, 0, 0);
  handle.nozzleGroup.rotation.set(0, 0, 0);
  handle.santaHatTailPivot.rotation.set(0, 0, 0);
  handle.flameGroup.visible = false;
  handle.flameGroup.scale.set(1, 1, 1);
  handle.santaHatGroup.visible = isWinter;
  handle.cockpitGlowMat.opacity = isHovered ? 0.56 : 0.22;
  handle.nozzleCoreMat.color.set('#FBBF24');
  handle.nozzleCoreMat.opacity = isHovered ? 0.62 : 0.24;
  handle.thrusterLight.intensity = isHovered ? 1.0 : 0.35;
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
 * Live procedural Three.js 3D high-craft monochrome studio capsule rocket back-to-top button.
 * Features a 28-segment sculpted fuselage with machined panel seams, circular chamfered
 * convex-glass porthole with interior cockpit glow, airfoil swept fins with root fairings
 * & wingtip pods, ribbed gimbal thruster bell, smooth curved Winter 3D Santa hat,
 * cached RoomEnvironment PBR reflections, organic zero-G attitude float + periodic 12s roll,
 * pre-flight hover pilot flame arming, and a 5-state hidden-reset liftoff lifecycle.
 */
export default function RocketScrollTop() {
  const prefersReducedMotion = useSafeReducedMotion();
  const { isChristmasEnabled } = useChristmasTheme();

  const [isDark, setIsDark] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [rocketState, setRocketState] = useState<RocketScrollState>('hidden');
  const [webglFailed, setWebglFailed] = useState(false);
  const [mobileArcadeActive, setMobileArcadeActive] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneHandleRef = useRef<CapsuleRocketSceneHandle | null>(null);
  const elapsedRef = useRef(0);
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
  const effectiveShouldRenderLoop =
    presentation.shouldRenderLoop && !mobileArcadeActive;
  const shouldRenderLoopRef = useRef(effectiveShouldRenderLoop);

  useEffect(() => {
    hoveredRef.current = hovered;
    if (prefersReducedMotion && sceneHandleRef.current) {
      renderStaticCapsuleFrame(
        sceneHandleRef.current,
        hovered,
        winterRef.current,
      );
    }
  }, [hovered, prefersReducedMotion]);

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
    shouldRenderLoopRef.current = effectiveShouldRenderLoop;
  }, [effectiveShouldRenderLoop]);

  // Pause & hide the 3D Rocket WebGL2 context during mobile CRT gameplay so a second
  // simultaneous 60fps WebGL context never stalls mobile phones when scrolled to the D-Pad
  useEffect(() => {
    const handleWorkbenchActivity = (event: Event) => {
      const detail = (event as CustomEvent<WorkbenchActivityDetail>).detail;
      setMobileArcadeActive(Boolean(detail?.playing && detail?.mobile));
    };
    window.addEventListener(WORKBENCH_ACTIVITY_EVENT, handleWorkbenchActivity);
    return () => {
      window.removeEventListener(
        WORKBENCH_ACTIVITY_EVENT,
        handleWorkbenchActivity,
      );
    };
  }, []);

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
      handle.envRT?.dispose();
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
    if (effectiveShouldRenderLoop) {
      handle.renderer.render(handle.scene, handle.camera);
    }
  }, [isDark, isChristmasEnabled, effectiveShouldRenderLoop]);

  // Run rAF strictly only while visible/igniting/launching, motion is allowed, and mobile arcade isn't active
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle || !effectiveShouldRenderLoop) return;

    if (prefersReducedMotion) {
      renderStaticCapsuleFrame(handle, hoveredRef.current, winterRef.current);
      return;
    }

    let rafId: number | null = null;
    let lastTime = performance.now();

    const step = (now: number) => {
      rafId = null;
      if (!shouldRenderLoopRef.current || document.hidden) return;

      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;
      elapsedRef.current += dt;
      const elapsed = elapsedRef.current;

      const currentState = stateRef.current;
      const isHovered = hoveredRef.current;
      const isWinter = winterRef.current;

      handle.santaHatGroup.visible = isWinter;

      const smooth = (rate: number) => 1 - Math.exp(-rate * dt);

      if (currentState === 'igniting') {
        const jitterX = Math.sin(elapsed * 72) * 0.026;
        const jitterZ = Math.cos(elapsed * 60) * 0.02;
        handle.rocketGroup.position.set(jitterX, -0.09, jitterZ);
        handle.rocketGroup.rotation.y +=
          (0 - handle.rocketGroup.rotation.y) * smooth(14);
        handle.rocketGroup.rotation.x +=
          (0.04 - handle.rocketGroup.rotation.x) * smooth(12);
        handle.rocketGroup.rotation.z +=
          (0 - handle.rocketGroup.rotation.z) * smooth(14);
        handle.nozzleGroup.rotation.z = Math.sin(elapsed * 52) * 0.06;
        handle.santaHatTailPivot.rotation.z = -0.12 + Math.sin(elapsed * 42) * 0.06;
      } else if (currentState === 'launching') {
        handle.rocketGroup.position.x *= 0.85;
        handle.rocketGroup.position.y +=
          (0.07 - handle.rocketGroup.position.y) * smooth(10);
        handle.rocketGroup.position.z = 0;
        handle.rocketGroup.rotation.y +=
          (0 - handle.rocketGroup.rotation.y) * smooth(14);
        handle.rocketGroup.rotation.x +=
          (0.02 - handle.rocketGroup.rotation.x) * smooth(10);
        handle.rocketGroup.rotation.z +=
          (0 - handle.rocketGroup.rotation.z) * smooth(14);
        handle.nozzleGroup.rotation.z = 0;
        handle.santaHatTailPivot.rotation.z +=
          (-0.22 - handle.santaHatTailPivot.rotation.z) * smooth(10);
      } else {
        const pose = computeRocketIdlePose(elapsed, isHovered);
        const lerpRate = isHovered ? 11 : 6.5;
        const k = smooth(lerpRate);

        handle.rocketGroup.position.x +=
          (pose.posX - handle.rocketGroup.position.x) * k;
        handle.rocketGroup.position.y +=
          (pose.posY - handle.rocketGroup.position.y) * k;
        handle.rocketGroup.position.z *= 0.85;
        handle.rocketGroup.rotation.x +=
          (pose.rotX - handle.rocketGroup.rotation.x) * k;
        handle.rocketGroup.rotation.z +=
          (pose.rotZ - handle.rocketGroup.rotation.z) * k;

        // Shortest-arc wrap when rolling or returning to upright hover lock
        let deltaY = pose.rotY - handle.rocketGroup.rotation.y;
        while (deltaY > Math.PI) deltaY -= Math.PI * 2;
        while (deltaY < -Math.PI) deltaY += Math.PI * 2;
        handle.rocketGroup.rotation.y += deltaY * (pose.isRolling ? smooth(14) : k);

        // Subtle gimbal engine micro-check on hover or calm neutral in zero-G idle
        const targetGimbal = isHovered
          ? Math.sin(elapsed * 8.5) * 0.085
          : Math.sin(elapsed * 0.92) * 0.03;
        handle.nozzleGroup.rotation.z +=
          (targetGimbal - handle.nozzleGroup.rotation.z) * smooth(10);

        handle.santaHatTailPivot.rotation.z +=
          (pose.hatSwayZ - handle.santaHatTailPivot.rotation.z) * smooth(8);
      }

      // Nozzle glow, cockpit telemetry glow & thruster flame choreography
      const firing =
        currentState === 'igniting' || currentState === 'launching';

      if (firing) {
        handle.flameGroup.visible = true;
        const flicker = 0.92 + Math.sin(elapsed * 62) * 0.14;
        const thrustScale = currentState === 'launching' ? 1.38 : 1.04;
        handle.flameGroup.scale.set(
          0.95 + Math.sin(elapsed * 48) * 0.06,
          thrustScale * flicker,
          0.95 + Math.cos(elapsed * 48) * 0.06,
        );
        handle.flameOuterMat.color.set('#F59E0B');
        handle.flameOuterMat.opacity = 0.9;
        handle.nozzleCoreMat.color.set('#FEF3C7');
        handle.nozzleCoreMat.opacity = 0.96;
        handle.cockpitGlowMat.color.set('#FEF3C7');
        handle.cockpitGlowMat.opacity = 0.72;
        handle.thrusterLight.intensity =
          currentState === 'launching' ? 2.9 : 2.2;
      } else if (isHovered) {
        // Pre-flight arming: compact flickering pilot flame cone + bright cockpit glow
        handle.flameGroup.visible = true;
        const pilotFlicker = 0.88 + Math.sin(elapsed * 44) * 0.16;
        handle.flameGroup.scale.set(0.64, 0.46 * pilotFlicker, 0.64);
        handle.flameOuterMat.color.set('#F59E0B');
        handle.flameOuterMat.opacity = 0.74;
        handle.nozzleCoreMat.color.set('#FDE68A');
        handle.nozzleCoreMat.opacity = 0.74 + Math.sin(elapsed * 18) * 0.1;
        handle.cockpitGlowMat.color.set('#BAE6FD');
        handle.cockpitGlowMat.opacity = 0.56 + Math.sin(elapsed * 7) * 0.08;
        handle.thrusterLight.intensity = 1.25;
      } else {
        // Calm zero-G standby: soft breathing warm pilot core deep inside nozzle, zero dots
        const idlePose = computeRocketIdlePose(elapsed, false);
        handle.flameGroup.visible = false;
        handle.nozzleCoreMat.color.set('#F59E0B');
        handle.nozzleCoreMat.opacity = idlePose.pilotGlow;
        handle.cockpitGlowMat.color.set('#93C5FD');
        handle.cockpitGlowMat.opacity = 0.2 + idlePose.pilotGlow * 0.28;
        handle.thrusterLight.intensity = 0.35 + idlePose.pilotGlow * 0.5;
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
  }, [effectiveShouldRenderLoop, prefersReducedMotion]);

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

  const isInteractive = rocketState === 'visible' && !mobileArcadeActive;

  return (
    <div
      data-testid="rocket-scroll-wrapper"
      data-rocket-state={rocketState}
      aria-hidden={!isInteractive}
      className="fixed right-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 sm:right-5 sm:bottom-5"
      style={{
        visibility: mobileArcadeActive ? 'hidden' : presentation.visibility,
        opacity: mobileArcadeActive ? 0 : presentation.opacity,
        pointerEvents: mobileArcadeActive ? 'none' : presentation.pointerEvents,
        transform: presentation.transform,
        transition: mobileArcadeActive ? 'none' : presentation.transition,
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
        className="relative flex h-[86px] w-[62px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] sm:h-[104px] sm:w-[74px]"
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
            width={74}
            height={104}
            aria-hidden="true"
            className="block h-full w-full bg-transparent"
          />
        )}
      </button>
    </div>
  );
}
