import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {
  CompanionColorsConfig,
  CompanionModelId,
} from '../../lib/companionConfig';

export type CompanionMood = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface CompanionAnimState {
  pointerX: number; // normalized [-1..1]
  pointerY: number; // normalized [-1..1]
  hovered: boolean;
  mood: CompanionMood;
  excitedTimer?: number;
}

export interface CompanionRigHandle {
  group: THREE.Group;
  modelId: CompanionModelId;
  applyColors: (colors: CompanionColorsConfig) => void;
  update: (dt: number, state: CompanionAnimState) => void;
  dispose: () => void;
}

interface ResourceBag {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

function createBag(): ResourceBag {
  return { geometries: [], materials: [], textures: [] };
}

function trackGeo<T extends THREE.BufferGeometry>(bag: ResourceBag, g: T): T {
  bag.geometries.push(g);
  return g;
}

function trackMat<T extends THREE.Material>(bag: ResourceBag, m: T): T {
  bag.materials.push(m);
  return m;
}

function trackTex<T extends THREE.Texture>(bag: ResourceBag, t: T): T {
  bag.textures.push(t);
  return t;
}

function disposeBag(bag: ResourceBag): void {
  for (const g of bag.geometries) g.dispose();
  for (const m of bag.materials) m.dispose();
  for (const t of bag.textures) t.dispose();
}

function makeStandardMat(
  bag: ResourceBag,
  color: string,
  roughness: number,
  metalness: number,
  extra?: Partial<THREE.MeshStandardMaterialParameters>,
): THREE.MeshStandardMaterial {
  return trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...extra,
    }),
  );
}

/**
 * 1. WALL-E Scout: Industrial beveled chassis, twin tank treads, articulated arms,
 * hydraulic neck stalk, slanted binocular eyes with tracking iris lenses & chest solar bar.
 */
function buildWalleScout(
  colors: CompanionColorsConfig,
  enableShadows: boolean,
): CompanionRigHandle {
  const bag = createBag();
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const primaryMat = makeStandardMat(bag, colors.primary, 0.36, 0.38);
  const secondaryMat = makeStandardMat(bag, colors.secondary, 0.62, 0.25);
  const metalMat = makeStandardMat(bag, '#9CA3AF', 0.28, 0.82);
  const glassDarkMat = makeStandardMat(bag, '#0B0E14', 0.12, 0.35);
  const accentMat = makeStandardMat(bag, colors.accent, 0.2, 0.15, {
    emissive: new THREE.Color(colors.accent),
    emissiveIntensity: 1.5,
  });

  // Twin sculpted rubber tank treads
  const treadGeo = trackGeo(bag, new RoundedBoxGeometry(0.085, 0.115, 0.29, 2, 0.032));
  const wheelGeo = trackGeo(bag, new THREE.CylinderGeometry(0.04, 0.04, 0.095, 12));
  for (const side of [-1, 1]) {
    const tread = new THREE.Mesh(treadGeo, secondaryMat);
    tread.position.set(side * 0.145, 0.058, 0.01);
    tread.castShadow = enableShadows;
    tread.receiveShadow = enableShadows;
    bodyRoot.add(tread);

    for (const wz of [-0.085, 0.0, 0.085]) {
      const wheel = new THREE.Mesh(wheelGeo, metalMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 0.145, 0.052, wz + 0.01);
      bodyRoot.add(wheel);
    }
  }

  // Beveled compact cube torso
  const torso = new THREE.Mesh(
    trackGeo(bag, new RoundedBoxGeometry(0.245, 0.215, 0.22, 3, 0.024)),
    primaryMat,
  );
  torso.position.set(0, 0.178, 0);
  torso.castShadow = enableShadows;
  torso.receiveShadow = enableShadows;
  bodyRoot.add(torso);

  // Chest bezel plate + solar charge LED segments
  const chestPlate = new THREE.Mesh(
    trackGeo(bag, new RoundedBoxGeometry(0.185, 0.078, 0.018, 2, 0.005)),
    secondaryMat,
  );
  chestPlate.position.set(0, 0.225, 0.106);
  bodyRoot.add(chestPlate);

  const ledGeo = trackGeo(bag, new THREE.BoxGeometry(0.022, 0.014, 0.012));
  for (let i = 0; i < 4; i++) {
    const led = new THREE.Mesh(ledGeo, i < 3 ? accentMat : metalMat);
    led.position.set(-0.048 + i * 0.032, 0.236, 0.114);
    bodyRoot.add(led);
  }

  // Articulated side manipulator arms with claw paddles
  const armPivots: THREE.Group[] = [];
  const armGeo = trackGeo(bag, new RoundedBoxGeometry(0.032, 0.034, 0.165, 2, 0.008));
  const palmGeo = trackGeo(bag, new RoundedBoxGeometry(0.048, 0.052, 0.028, 2, 0.006));
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.145, 0.195, 0.02);
    const arm = new THREE.Mesh(armGeo, metalMat);
    arm.position.set(0, 0, 0.075);
    pivot.add(arm);

    const palm = new THREE.Mesh(palmGeo, secondaryMat);
    palm.position.set(0, 0, 0.16);
    pivot.add(palm);

    bodyRoot.add(pivot);
    armPivots.push(pivot);
  }

  // Hydraulic tilted neck stalk
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.28, -0.015);
  bodyRoot.add(neckPivot);

  const neckStalk = new THREE.Mesh(
    trackGeo(bag, new THREE.CylinderGeometry(0.024, 0.034, 0.11, 12)),
    secondaryMat,
  );
  neckStalk.position.set(0, 0.05, 0.01);
  neckStalk.rotation.x = 0.2;
  neckPivot.add(neckStalk);

  const neckCollar = new THREE.Mesh(
    trackGeo(bag, new THREE.TorusGeometry(0.036, 0.008, 8, 16)),
    metalMat,
  );
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.set(0, 0.018, 0);
  neckPivot.add(neckCollar);

  // Iconic dual slanted binocular head pods
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.115, 0.03);
  neckPivot.add(headPivot);

  const bridge = new THREE.Mesh(
    trackGeo(bag, new RoundedBoxGeometry(0.075, 0.032, 0.06, 2, 0.008)),
    metalMat,
  );
  headPivot.add(bridge);

  const eyeGroups: THREE.Group[] = [];
  const podGeo = trackGeo(bag, new RoundedBoxGeometry(0.105, 0.088, 0.132, 3, 0.026));
  const rimGeo = trackGeo(bag, new THREE.TorusGeometry(0.034, 0.007, 8, 20));
  const lensGeo = trackGeo(bag, new THREE.CircleGeometry(0.031, 18));
  const irisGeo = trackGeo(bag, new THREE.RingGeometry(0.009, 0.022, 18));
  const pupilGeo = trackGeo(bag, new THREE.CircleGeometry(0.009, 14));

  for (const side of [-1, 1]) {
    const podGroup = new THREE.Group();
    podGroup.position.set(side * 0.068, 0, 0);
    // Gentle empathetic droop tilt
    podGroup.rotation.z = side * -0.14;

    const pod = new THREE.Mesh(podGeo, primaryMat);
    pod.castShadow = enableShadows;
    podGroup.add(pod);

    const rim = new THREE.Mesh(rimGeo, secondaryMat);
    rim.position.set(0, 0, 0.066);
    podGroup.add(rim);

    const lens = new THREE.Mesh(lensGeo, glassDarkMat);
    lens.position.set(0, 0, 0.065);
    podGroup.add(lens);

    const iris = new THREE.Mesh(irisGeo, accentMat);
    iris.position.set(0, 0, 0.067);
    podGroup.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, glassDarkMat);
    pupil.position.set(0, 0, 0.068);
    podGroup.add(pupil);

    headPivot.add(podGroup);
    eyeGroups.push(podGroup);
  }

  let elapsed = 0;
  let blinkTimer = 3.2;
  let blinkProgress = 0;

  return {
    group,
    modelId: 'walle-scout',
    applyColors(next) {
      primaryMat.color.set(next.primary);
      secondaryMat.color.set(next.secondary);
      accentMat.color.set(next.accent);
      accentMat.emissive.set(next.accent);
    },
    update(dt, state) {
      elapsed += dt;
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkProgress = 1;
        blinkTimer = 3.4 + (Math.sin(elapsed * 1.7) * 0.5 + 0.5) * 2.2;
      }
      if (blinkProgress > 0) {
        blinkProgress = Math.max(0, blinkProgress - dt * 5.2);
      }

      const blinkScaleY =
        blinkProgress > 0 ? Math.max(0.16, Math.abs(blinkProgress * 2 - 1)) : 1;
      for (let i = 0; i < eyeGroups.length; i++) {
        eyeGroups[i].scale.y = blinkScaleY;
        const droop = state.hovered || state.mood === 'speaking' ? -0.06 : -0.15;
        eyeGroups[i].rotation.z = (i === 0 ? -1 : 1) * droop;
      }

      const excited = Math.max(0, state.excitedTimer ?? 0);
      const bobSpeed =
        state.mood === 'thinking' ? 4.8 : state.hovered ? 3.2 : 1.7;
      bodyRoot.position.y =
        Math.sin(elapsed * bobSpeed) * (state.hovered ? 0.012 : 0.005) +
        Math.sin(excited * 18) * excited * 0.04;

      const targetYaw = THREE.MathUtils.clamp(state.pointerX * 0.48, -0.52, 0.52);
      const targetPitch = THREE.MathUtils.clamp(state.pointerY * -0.26, -0.32, 0.28);
      headPivot.rotation.y = THREE.MathUtils.lerp(
        headPivot.rotation.y,
        targetYaw + (state.mood === 'thinking' ? Math.sin(elapsed * 2.4) * 0.16 : 0),
        Math.min(1, dt * 7),
      );
      headPivot.rotation.x = THREE.MathUtils.lerp(
        headPivot.rotation.x,
        targetPitch + (state.mood === 'listening' ? -0.08 : 0),
        Math.min(1, dt * 7),
      );

      // Wave right arm playfully when hovered or excited
      const wave =
        state.hovered || excited > 0
          ? -0.45 + Math.sin(elapsed * 9) * 0.22
          : Math.sin(elapsed * 1.4) * 0.05;
      armPivots[0].rotation.x = THREE.MathUtils.lerp(
        armPivots[0].rotation.x,
        Math.sin(elapsed * 1.2 + 0.8) * 0.04,
        Math.min(1, dt * 6),
      );
      armPivots[1].rotation.x = THREE.MathUtils.lerp(
        armPivots[1].rotation.x,
        wave,
        Math.min(1, dt * 8),
      );

      accentMat.emissiveIntensity =
        state.mood === 'thinking'
          ? 1.1 + Math.sin(elapsed * 9) * 0.8
          : state.mood === 'speaking'
            ? 1.5 + Math.sin(elapsed * 14) * 0.5
            : state.hovered
              ? 2.1
              : 1.45;
    },
    dispose() {
      disposeBag(bag);
    },
  };
}

/**
 * 2. EVE / Braun Hover Pod: Sculpted porcelain-metal ovoid with recessed dark visor
 * and animated glowing crescent LED eyes + detached floating arms.
 */
function buildEveOrb(
  colors: CompanionColorsConfig,
  enableShadows: boolean,
): CompanionRigHandle {
  const bag = createBag();
  const group = new THREE.Group();
  const hoverRoot = new THREE.Group();
  group.add(hoverRoot);

  const primaryMat = makeStandardMat(bag, colors.primary, 0.22, 0.28);
  const secondaryMat = makeStandardMat(bag, colors.secondary, 0.45, 0.35);
  const visorMat = makeStandardMat(bag, '#07090D', 0.08, 0.45);
  const accentMat = makeStandardMat(bag, colors.accent, 0.16, 0.1, {
    emissive: new THREE.Color(colors.accent),
    emissiveIntensity: 1.7,
  });

  // Sculpted egg-like torso
  const torsoPts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.058, 0.025),
    new THREE.Vector2(0.11, 0.095),
    new THREE.Vector2(0.128, 0.185),
    new THREE.Vector2(0.116, 0.255),
    new THREE.Vector2(0.072, 0.278),
    new THREE.Vector2(0.001, 0.28),
  ];
  const torso = new THREE.Mesh(
    trackGeo(bag, new THREE.LatheGeometry(torsoPts, 28)),
    primaryMat,
  );
  torso.position.y = 0.04;
  torso.castShadow = enableShadows;
  hoverRoot.add(torso);

  // Subtle waist ring seam
  const seam = new THREE.Mesh(
    trackGeo(bag, new THREE.TorusGeometry(0.114, 0.005, 8, 28)),
    secondaryMat,
  );
  seam.rotation.x = Math.PI / 2;
  seam.position.y = 0.285;
  hoverRoot.add(seam);

  // Floating sleek head + concave dark face visor
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.39, 0);
  hoverRoot.add(headPivot);

  const head = new THREE.Mesh(
    trackGeo(bag, new THREE.SphereGeometry(0.118, 24, 20)),
    primaryMat,
  );
  head.scale.set(1.06, 0.78, 0.92);
  head.castShadow = enableShadows;
  headPivot.add(head);

  const visor = new THREE.Mesh(
    trackGeo(bag, new THREE.SphereGeometry(0.108, 22, 16, -0.78, 1.56, 1.05, 0.98)),
    visorMat,
  );
  visor.position.set(0, -0.005, 0.015);
  visor.scale.set(1.06, 0.8, 0.96);
  headPivot.add(visor);

  const eyes: THREE.Mesh[] = [];
  const eyeGeo = trackGeo(bag, new THREE.SphereGeometry(0.02, 12, 10));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, accentMat);
    eye.scale.set(1.25, 0.62, 0.35);
    eye.position.set(side * 0.036, 0.006, 0.114);
    eye.rotation.z = side * -0.1;
    headPivot.add(eye);
    eyes.push(eye);
  }

  // Detached floating fin-arms
  const armGeo = trackGeo(bag, new THREE.CapsuleGeometry(0.024, 0.155, 6, 12));
  const arms: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, primaryMat);
    arm.position.set(side * 0.165, 0.21, 0.01);
    arm.rotation.z = side * 0.16;
    arm.castShadow = enableShadows;
    hoverRoot.add(arm);
    arms.push(arm);
  }

  let elapsed = 0;

  return {
    group,
    modelId: 'eve-orb',
    applyColors(next) {
      primaryMat.color.set(next.primary);
      secondaryMat.color.set(next.secondary);
      accentMat.color.set(next.accent);
      accentMat.emissive.set(next.accent);
    },
    update(dt, state) {
      elapsed += dt;
      const excited = Math.max(0, state.excitedTimer ?? 0);
      hoverRoot.position.y =
        0.025 +
        Math.sin(elapsed * 2.2) * 0.022 +
        Math.sin(excited * 16) * excited * 0.04;

      headPivot.rotation.y = THREE.MathUtils.lerp(
        headPivot.rotation.y,
        THREE.MathUtils.clamp(state.pointerX * 0.45, -0.5, 0.5),
        Math.min(1, dt * 7),
      );
      headPivot.rotation.x = THREE.MathUtils.lerp(
        headPivot.rotation.x,
        THREE.MathUtils.clamp(state.pointerY * -0.22, -0.26, 0.26),
        Math.min(1, dt * 7),
      );

      arms[0].position.y = 0.21 + Math.sin(elapsed * 2.6 + 0.5) * 0.014;
      arms[1].position.y =
        0.21 +
        Math.sin(elapsed * 2.6 + 1.4) * 0.014 +
        (state.hovered ? 0.035 : 0);

      const eyeH = state.mood === 'speaking' ? 0.72 + Math.sin(elapsed * 14) * 0.18 : 0.62;
      for (const eye of eyes) {
        eye.scale.y = state.hovered ? 0.78 : eyeH;
      }

      accentMat.emissiveIntensity =
        state.mood === 'thinking'
          ? 1.2 + Math.sin(elapsed * 8) * 0.75
          : state.hovered
            ? 2.2
            : 1.65;
    },
    dispose() {
      disposeBag(bag);
    },
  };
}

/**
 * 3. CRT Desk Buddy: Miniature studio CRT head with animated CanvasTexture pixel faces
 * and dipole brass antenna matching the Hero Workbench aesthetic.
 */
function buildCrtBuddy(
  colors: CompanionColorsConfig,
  enableShadows: boolean,
): CompanionRigHandle {
  const bag = createBag();
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const primaryMat = makeStandardMat(bag, colors.primary, 0.42, 0.22);
  const secondaryMat = makeStandardMat(bag, colors.secondary, 0.52, 0.35);
  const antennaMat = makeStandardMat(bag, '#D4AF37', 0.26, 0.85);
  const beadMat = makeStandardMat(bag, colors.accent, 0.2, 0.2, {
    emissive: new THREE.Color(colors.accent),
    emissiveIntensity: 1.8,
  });

  // Live 256×192 face canvas
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256;
  faceCanvas.height = 192;
  const fctx = faceCanvas.getContext('2d');
  const faceTex = trackTex(bag, new THREE.CanvasTexture(faceCanvas));
  faceTex.colorSpace = THREE.SRGBColorSpace;
  let currentAccent = colors.accent;

  const drawFace = (mood: CompanionMood, hovered: boolean, t: number) => {
    if (!fctx) return;
    fctx.fillStyle = '#090B0E';
    fctx.fillRect(0, 0, 256, 192);
    // Faint CRT scanlines
    fctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 192; y += 6) fctx.fillRect(0, y, 256, 2);

    fctx.fillStyle = currentAccent;
    fctx.strokeStyle = currentAccent;
    fctx.lineWidth = 8;
    fctx.lineCap = 'round';
    fctx.textAlign = 'center';
    fctx.textBaseline = 'middle';

    if (mood === 'thinking') {
      const dotCount = (Math.floor(t * 4) % 3) + 1;
      for (let i = 0; i < 3; i++) {
        fctx.globalAlpha = i < dotCount ? 1 : 0.22;
        fctx.beginPath();
        fctx.arc(88 + i * 40, 96, 10, 0, Math.PI * 2);
        fctx.fill();
      }
      fctx.globalAlpha = 1;
    } else if (hovered) {
      fctx.font = 'bold 58px ui-monospace, Menlo, monospace';
      fctx.fillText('^  ^', 128, 86);
      fctx.beginPath();
      fctx.arc(128, 122, 20, 0.15, Math.PI - 0.15);
      fctx.stroke();
    } else {
      const isBlink = t % 4.1 > 3.94;
      if (isBlink) {
        fctx.fillRect(68, 82, 36, 8);
        fctx.fillRect(152, 82, 36, 8);
      } else {
        fctx.fillRect(72, 66, 28, 34);
        fctx.fillRect(156, 66, 28, 34);
      }
      const mouthH = mood === 'speaking' ? 12 + Math.abs(Math.sin(t * 14)) * 14 : 6;
      fctx.fillRect(102, 124, 52, mouthH);
    }
    faceTex.needsUpdate = true;
  };

  drawFace('idle', false, 0);

  // Pedestal base & swivel stand
  const base = new THREE.Mesh(
    trackGeo(bag, new THREE.CylinderGeometry(0.115, 0.135, 0.036, 22)),
    secondaryMat,
  );
  base.position.y = 0.018;
  base.castShadow = enableShadows;
  bodyRoot.add(base);

  const stand = new THREE.Mesh(
    trackGeo(bag, new THREE.BoxGeometry(0.068, 0.09, 0.056)),
    secondaryMat,
  );
  stand.position.y = 0.075;
  bodyRoot.add(stand);

  // CRT head shell
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.245, 0);
  bodyRoot.add(headPivot);

  const shell = new THREE.Mesh(
    trackGeo(bag, new RoundedBoxGeometry(0.32, 0.26, 0.24, 3, 0.028)),
    primaryMat,
  );
  shell.castShadow = enableShadows;
  headPivot.add(shell);

  const bezel = new THREE.Mesh(
    trackGeo(bag, new RoundedBoxGeometry(0.27, 0.205, 0.024, 2, 0.01)),
    secondaryMat,
  );
  bezel.position.set(0, 0.005, 0.115);
  headPivot.add(bezel);

  const screenMat = trackMat(
    bag,
    new THREE.MeshBasicMaterial({ map: faceTex }),
  );
  const screen = new THREE.Mesh(
    trackGeo(bag, new THREE.PlaneGeometry(0.228, 0.172)),
    screenMat,
  );
  screen.position.set(0, 0.005, 0.129);
  headPivot.add(screen);

  // Top dipole antenna
  const ant = new THREE.Mesh(
    trackGeo(bag, new THREE.CylinderGeometry(0.006, 0.009, 0.12, 8)),
    antennaMat,
  );
  ant.position.set(0.055, 0.18, -0.02);
  ant.rotation.z = -0.22;
  headPivot.add(ant);

  const antTip = new THREE.Mesh(
    trackGeo(bag, new THREE.SphereGeometry(0.019, 12, 10)),
    beadMat,
  );
  antTip.position.set(0.072, 0.24, -0.02);
  headPivot.add(antTip);

  let elapsed = 0;
  let lastDraw = 0;

  return {
    group,
    modelId: 'crt-buddy',
    applyColors(next) {
      currentAccent = next.accent;
      primaryMat.color.set(next.primary);
      secondaryMat.color.set(next.secondary);
      beadMat.color.set(next.accent);
      beadMat.emissive.set(next.accent);
      drawFace('idle', false, elapsed);
    },
    update(dt, state) {
      elapsed += dt;
      const excited = Math.max(0, state.excitedTimer ?? 0);
      headPivot.position.y =
        0.245 + Math.sin(elapsed * 2.1) * 0.006 + Math.sin(excited * 16) * excited * 0.03;
      headPivot.rotation.y = THREE.MathUtils.lerp(
        headPivot.rotation.y,
        THREE.MathUtils.clamp(state.pointerX * 0.42, -0.48, 0.48),
        Math.min(1, dt * 7),
      );
      headPivot.rotation.x = THREE.MathUtils.lerp(
        headPivot.rotation.x,
        THREE.MathUtils.clamp(state.pointerY * -0.22, -0.26, 0.26),
        Math.min(1, dt * 7),
      );

      if (elapsed - lastDraw >= 0.12) {
        lastDraw = elapsed;
        drawFace(state.mood, state.hovered, elapsed);
      }
      beadMat.emissiveIntensity =
        state.mood === 'thinking' ? 1.2 + Math.sin(elapsed * 10) * 0.9 : 1.75;
    },
    dispose() {
      disposeBag(bag);
    },
  };
}

/**
 * 4. Aperture Servo Drone: Precision spherical lens chassis with orthogonal
 * counter-rotating brushed gimbal rings and tracking iris pupil.
 */
function buildServoDrone(
  colors: CompanionColorsConfig,
  enableShadows: boolean,
): CompanionRigHandle {
  const bag = createBag();
  const group = new THREE.Group();
  const floatRoot = new THREE.Group();
  floatRoot.position.y = 0.24;
  group.add(floatRoot);

  const primaryMat = makeStandardMat(bag, colors.primary, 0.28, 0.62);
  const secondaryMat = makeStandardMat(bag, colors.secondary, 0.42, 0.48);
  const glassMat = makeStandardMat(bag, '#07090D', 0.08, 0.42);
  const accentMat = makeStandardMat(bag, colors.accent, 0.16, 0.15, {
    emissive: new THREE.Color(colors.accent),
    emissiveIntensity: 1.9,
  });

  const coreGroup = new THREE.Group();
  floatRoot.add(coreGroup);

  const sphere = new THREE.Mesh(
    trackGeo(bag, new THREE.SphereGeometry(0.118, 26, 22)),
    primaryMat,
  );
  sphere.castShadow = enableShadows;
  coreGroup.add(sphere);

  const band = new THREE.Mesh(
    trackGeo(bag, new THREE.TorusGeometry(0.12, 0.008, 8, 28)),
    secondaryMat,
  );
  coreGroup.add(band);

  const lensRing = new THREE.Mesh(
    trackGeo(bag, new THREE.TorusGeometry(0.056, 0.014, 10, 22)),
    secondaryMat,
  );
  lensRing.position.z = 0.105;
  coreGroup.add(lensRing);

  const glass = new THREE.Mesh(
    trackGeo(bag, new THREE.CircleGeometry(0.048, 20)),
    glassMat,
  );
  glass.position.z = 0.106;
  coreGroup.add(glass);

  const iris = new THREE.Mesh(
    trackGeo(bag, new THREE.RingGeometry(0.018, 0.036, 20)),
    accentMat,
  );
  iris.position.z = 0.108;
  coreGroup.add(iris);

  // Two precision counter-rotating gimbal rings
  const ringOuter = new THREE.Mesh(
    trackGeo(bag, new THREE.TorusGeometry(0.168, 0.009, 8, 32)),
    secondaryMat,
  );
  floatRoot.add(ringOuter);

  const ringInner = new THREE.Mesh(
    trackGeo(bag, new THREE.TorusGeometry(0.145, 0.007, 8, 28)),
    primaryMat,
  );
  ringInner.rotation.x = Math.PI / 2;
  floatRoot.add(ringInner);

  let elapsed = 0;

  return {
    group,
    modelId: 'servo-drone',
    applyColors(next) {
      primaryMat.color.set(next.primary);
      secondaryMat.color.set(next.secondary);
      accentMat.color.set(next.accent);
      accentMat.emissive.set(next.accent);
    },
    update(dt, state) {
      elapsed += dt;
      const excited = Math.max(0, state.excitedTimer ?? 0);
      const speedMul = state.mood === 'thinking' ? 3.2 : state.hovered ? 2.1 : 1;
      floatRoot.position.y =
        0.24 + Math.sin(elapsed * 2.2) * 0.018 + Math.sin(excited * 16) * excited * 0.035;

      ringOuter.rotation.y += dt * 0.65 * speedMul;
      ringOuter.rotation.x = Math.sin(elapsed * 0.8) * 0.35;
      ringInner.rotation.z -= dt * 0.85 * speedMul;

      coreGroup.rotation.y = THREE.MathUtils.lerp(
        coreGroup.rotation.y,
        THREE.MathUtils.clamp(state.pointerX * 0.52, -0.58, 0.58),
        Math.min(1, dt * 8),
      );
      coreGroup.rotation.x = THREE.MathUtils.lerp(
        coreGroup.rotation.x,
        THREE.MathUtils.clamp(state.pointerY * -0.32, -0.36, 0.36),
        Math.min(1, dt * 8),
      );

      accentMat.emissiveIntensity =
        state.mood === 'thinking'
          ? 1.2 + Math.sin(elapsed * 10) * 0.9
          : state.hovered
            ? 2.4
            : 1.85;
    },
    dispose() {
      disposeBag(bag);
    },
  };
}

/**
 * Shared procedural PBR robot companion factory used identically on BOTH
 * the 3D Hero Workbench desk and the floating bottom-left companion widget.
 */
export function buildCompanionRobot(
  modelId: CompanionModelId,
  colors: CompanionColorsConfig,
  options?: { enableShadows?: boolean; customGlbUrl?: string | null },
): CompanionRigHandle {
  const enableShadows = Boolean(options?.enableShadows);
  if (modelId === 'eve-orb') return buildEveOrb(colors, enableShadows);
  if (modelId === 'crt-buddy') return buildCrtBuddy(colors, enableShadows);
  if (modelId === 'servo-drone') return buildServoDrone(colors, enableShadows);

  // For 'walle-scout' or 'custom-glb' (builds immediate WALL-E Scout placeholder,
  // then swaps in the owner's normalized .glb asynchronously once loaded).
  const handle = buildWalleScout(colors, enableShadows);
  if (modelId === 'custom-glb' && options?.customGlbUrl) {
    let cancelled = false;
    const glbContainer = new THREE.Group();
    const originalDispose = handle.dispose;
    const originalUpdate = handle.update;

    void import('three/examples/jsm/loaders/GLTFLoader.js').then(
      ({ GLTFLoader }) => {
        if (cancelled) return;
        const loader = new GLTFLoader();
        loader.load(
          options.customGlbUrl!,
          (gltf) => {
            if (cancelled) return;
            const root = gltf.scene;
            const box = new THREE.Box3().setFromObject(root);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            const targetHeight = 0.44;
            const scale = targetHeight / maxDim;
            root.scale.setScalar(scale);

            const scaledBox = new THREE.Box3().setFromObject(root);
            const center = scaledBox.getCenter(new THREE.Vector3());
            root.position.set(-center.x, -scaledBox.min.y, -center.z);

            // Replace placeholder children smoothly
            while (handle.group.children.length > 0) {
              handle.group.remove(handle.group.children[0]);
            }
            glbContainer.add(root);
            handle.group.add(glbContainer);
          },
          undefined,
          () => {
            // Keep WALL-E Scout fallback silently if custom GLB URL fails to load
          },
        );
      },
    );

    let elapsed = 0;
    return {
      ...handle,
      modelId: 'custom-glb',
      update(dt, state) {
        if (glbContainer.children.length === 0) {
          originalUpdate(dt, state);
          return;
        }
        elapsed += dt;
        const excited = Math.max(0, state.excitedTimer ?? 0);
        glbContainer.position.y =
          Math.sin(elapsed * 2.0) * 0.012 +
          Math.sin(excited * 16) * excited * 0.035;
        glbContainer.rotation.y = THREE.MathUtils.lerp(
          glbContainer.rotation.y,
          THREE.MathUtils.clamp(state.pointerX * 0.42, -0.48, 0.48),
          Math.min(1, dt * 7),
        );
      },
      dispose() {
        cancelled = true;
        originalDispose();
      },
    };
  }

  return handle;
}
