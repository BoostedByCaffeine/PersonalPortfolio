import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Builds a subtly tapered sculpted PBT keycap geometry in unit X/Z [-0.5..0.5]
 * and Y [-0.011..0.011] space so instanced keycaps catch natural top-rim specular
 * highlights instead of looking like flat razor-edged cubes.
 */
function buildSculptedKeycapGeometry(): THREE.BufferGeometry {
  const halfH = 0.011;
  const topInset = 0.43; // 86% top dish footprint vs 100% base skirt
  const baseHalf = 0.5;
  const bevelY = halfH - 0.0024;
  const topY = halfH;
  const baseY = -halfH;

  // 3 stacked rectangular rings (base skirt -> shoulder chamfer -> top cap)
  const rings: ReadonlyArray<[number, number]> = [
    [baseHalf, baseY],
    [0.465, bevelY],
    [topInset, topY],
  ];

  const positions: number[] = [];
  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };
  const pushQuad = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
  ) => {
    pushTri(ax, ay, az, bx, by, bz, cx, cy, cz);
    pushTri(ax, ay, az, cx, cy, cz, dx, dy, dz);
  };

  // Side & chamfer skirts between consecutive rings (outward CCW winding)
  for (let r = 0; r < rings.length - 1; r++) {
    const [s0, y0] = rings[r];
    const [s1, y1] = rings[r + 1];
    // +Z front
    pushQuad(-s0, y0, s0, s0, y0, s0, s1, y1, s1, -s1, y1, s1);
    // +X right
    pushQuad(s0, y0, s0, s0, y0, -s0, s1, y1, -s1, s1, y1, s1);
    // -Z back
    pushQuad(s0, y0, -s0, -s0, y0, -s0, -s1, y1, -s1, s1, y1, -s1);
    // -X left
    pushQuad(-s0, y0, -s0, -s0, y0, s0, -s1, y1, s1, -s1, y1, -s1);
  }

  // Flat top cap face (+Y)
  pushQuad(
    -topInset, topY, topInset,
    topInset, topY, topInset,
    topInset, topY, -topInset,
    -topInset, topY, -topInset,
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export interface KeyboardKeyEntry {
  index: number;
  basePosition: THREE.Vector3;
  scale: THREE.Vector3;
  press: number;
}

export interface MechanicalKeyboardRig {
  group: THREE.Group;
  keycapsMesh: THREE.InstancedMesh;
  trackedKeys: Map<string, KeyboardKeyEntry>;
}

export interface MiniJoystickRig {
  group: THREE.Group;
  stickPivot: THREE.Group;
  actionButtonA: THREE.Mesh;
  actionButtonB: THREE.Mesh;
  buttonRestY: number;
}

export interface AquaFlaskRig {
  group: THREE.Group;
  restRotationY: number;
}

export interface DeskPropMaterials {
  chassisDarkMat: THREE.MeshStandardMaterial;
  chassisMidMat: THREE.MeshStandardMaterial;
  bezelInnerMat: THREE.MeshStandardMaterial;
  brushedAluminumMat: THREE.MeshStandardMaterial;
  darkMetalMat: THREE.MeshStandardMaterial;
}

interface Trackers {
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
  tagInteractive: (object: THREE.Object3D, payload: Record<string, unknown>) => void;
  addContactShadow: (
    x: number,
    z: number,
    sx: number,
    sz: number,
    y?: number,
  ) => void;
}

/**
 * Builds a compact 65% mechanical keyboard with a single InstancedMesh for all 65 sculpted keycaps,
 * anodized aluminum chassis, and braided coiled desk cable.
 */
export function buildMechanicalKeyboard(
  mats: DeskPropMaterials,
  trackers: Trackers,
  enableShadows: boolean,
): MechanicalKeyboardRig {
  const group = new THREE.Group();
  group.position.set(-0.32, 0, 0.72);
  group.rotation.y = 0.03;

  // Low-profile sloped aluminum keyboard chassis
  const caseW = 1.04;
  const caseD = 0.36;
  const caseH = 0.044;

  const baseBody = new THREE.Mesh(
    trackers.trackGeo(new RoundedBoxGeometry(caseW, caseH, caseD, 2, 0.008)),
    mats.chassisDarkMat,
  );
  baseBody.position.set(0, caseH / 2 + 0.006, 0);
  baseBody.rotation.x = 0.055;
  baseBody.castShadow = enableShadows;
  baseBody.receiveShadow = enableShadows;
  group.add(baseBody);

  // Machined brushed-aluminum front accent bevel
  const frontBevel = new THREE.Mesh(
    trackers.trackGeo(
      new RoundedBoxGeometry(caseW - 0.01, 0.014, 0.012, 2, 0.003),
    ),
    mats.brushedAluminumMat,
  );
  frontBevel.position.set(0, 0.022, caseD / 2 + 0.002);
  group.add(frontBevel);

  // Recessed switch plate
  const switchPlate = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(caseW - 0.04, 0.008, caseD - 0.04)),
    mats.bezelInnerMat,
  );
  switchPlate.position.set(0, caseH + 0.006, 0);
  switchPlate.rotation.x = 0.055;
  group.add(switchPlate);

  // Tilted keydeck group so all instanced keycaps align cleanly with the case slope
  const keyDeck = new THREE.Group();
  keyDeck.position.set(0, caseH + 0.013, 0);
  keyDeck.rotation.x = 0.055;
  group.add(keyDeck);

  // Define 5 ergonomic 65% rows (width in key units, total 15u per row)
  interface KeySpec {
    u: number;
    tone: 'alpha' | 'mod' | 'accent';
    code?: string;
  }

  const rows: KeySpec[][] = [
    // Row 0: Esc + 1..0 - = Backspace + Del
    [
      { u: 1, tone: 'accent', code: 'Escape' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 2, tone: 'mod' },
    ],
    // Row 1: Tab + Q W E R T Y U I O P [ ] \
    [
      { u: 1.5, tone: 'mod' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'accent', code: 'KeyW' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha', code: 'KeyP' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1.5, tone: 'mod' },
    ],
    // Row 2: Caps + A S D F G H J K L ; ' Enter
    [
      { u: 1.75, tone: 'mod' },
      { u: 1, tone: 'accent', code: 'KeyA' },
      { u: 1, tone: 'accent', code: 'KeyS' },
      { u: 1, tone: 'accent', code: 'KeyD' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 2.25, tone: 'accent', code: 'Enter' },
    ],
    // Row 3: Shift + Z..M , . / Shift + Up
    [
      { u: 2.25, tone: 'mod' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1, tone: 'alpha' },
      { u: 1.75, tone: 'mod' },
      { u: 1, tone: 'accent', code: 'ArrowUp' },
    ],
    // Row 4: Ctrl Win Alt Space Alt Fn Left Down Right
    [
      { u: 1.25, tone: 'mod' },
      { u: 1.25, tone: 'mod' },
      { u: 1.25, tone: 'mod' },
      { u: 6.25, tone: 'accent', code: 'Space' },
      { u: 1, tone: 'mod' },
      { u: 1, tone: 'mod' },
      { u: 1, tone: 'accent', code: 'ArrowLeft' },
      { u: 1, tone: 'accent', code: 'ArrowDown' },
      { u: 1, tone: 'accent', code: 'ArrowRight' },
    ],
  ];

  let totalKeys = 0;
  for (const row of rows) totalKeys += row.length;

  const keyGeo = trackers.trackGeo(buildSculptedKeycapGeometry());
  const keyMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.62,
      metalness: 0.08,
    }),
  );
  const keycapsMesh = new THREE.InstancedMesh(keyGeo, keyMat, totalKeys);
  keycapsMesh.castShadow = false;
  keycapsMesh.receiveShadow = enableShadows;

  const unitSize = 0.062;
  const keyGap = 0.007;
  const rowPitch = 0.062;
  const startX = -(15 * unitSize) / 2;
  const startZ = -((rows.length - 1) * rowPitch) / 2;

  const toneColors = {
    alpha: new THREE.Color('#27272D'),
    mod: new THREE.Color('#3F3F48'),
    accent: new THREE.Color('#D4D4D8'),
  };

  const trackedKeys = new Map<string, KeyboardKeyEntry>();
  const dummy = new THREE.Object3D();
  let idx = 0;

  for (let r = 0; r < rows.length; r++) {
    let cursorU = 0;
    const z = startZ + r * rowPitch;
    for (const key of rows[r]) {
      const w = key.u * unitSize - keyGap;
      const d = unitSize - keyGap;
      const x = startX + (cursorU + key.u / 2) * unitSize;
      const y = 0.011;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w, 1, d);
      dummy.updateMatrix();
      keycapsMesh.setMatrixAt(idx, dummy.matrix);
      keycapsMesh.setColorAt(idx, toneColors[key.tone]);

      if (key.code) {
        trackedKeys.set(key.code, {
          index: idx,
          basePosition: new THREE.Vector3(x, y, z),
          scale: new THREE.Vector3(w, 1, d),
          press: 0,
        });
      }

      cursorU += key.u;
      idx += 1;
    }
  }
  keycapsMesh.instanceMatrix.needsUpdate = true;
  if (keycapsMesh.instanceColor) keycapsMesh.instanceColor.needsUpdate = true;
  keycapsMesh.computeBoundingSphere();
  keyDeck.add(keycapsMesh);

  // Braided USB-C desk cable + machined aviator connector curving toward CRT stand
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.025, -caseD / 2),
    new THREE.Vector3(-0.34, 0.018, -caseD / 2 - 0.14),
    new THREE.Vector3(-0.18, 0.014, -caseD / 2 - 0.24),
    new THREE.Vector3(0.06, 0.014, -caseD / 2 - 0.36),
  ]);
  const cableMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.TubeGeometry(cableCurve, 18, 0.0075, 8, false)),
    mats.bezelInnerMat,
  );
  group.add(cableMesh);

  const aviatorPlug = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.065, 12)),
    mats.brushedAluminumMat,
  );
  aviatorPlug.rotation.z = Math.PI / 2;
  aviatorPlug.rotation.y = 0.52;
  aviatorPlug.position.set(-0.22, 0.018, -caseD / 2 - 0.22);
  group.add(aviatorPlug);

  trackers.tagInteractive(group, {
    interactType: 'keyboard',
    title: '65% Mechanical Keyboard',
    description: 'WASD / Arrows & Space · Live synced once a disk boots',
  });
  trackers.addContactShadow(-0.32, 0.72, 1.16, 0.46, 0.0068);

  return { group, keycapsMesh, trackedKeys };
}

/**
 * Builds a tactile retro mini arcade fightstick with live tilting ball-top lever and 4 push-buttons.
 */
export function buildMiniArcadeJoystick(
  mats: DeskPropMaterials,
  trackers: Trackers,
  enableShadows: boolean,
): MiniJoystickRig {
  const group = new THREE.Group();
  group.position.set(0.56, 0, 0.74);
  group.rotation.y = -0.16;

  // Main angled arcade stick casing
  const boxW = 0.44;
  const boxH = 0.064;
  const boxD = 0.31;

  const housing = new THREE.Mesh(
    trackers.trackGeo(new RoundedBoxGeometry(boxW, boxH, boxD, 3, 0.012)),
    mats.chassisDarkMat,
  );
  housing.position.set(0, boxH / 2 + 0.004, 0);
  housing.castShadow = enableShadows;
  housing.receiveShadow = enableShadows;
  group.add(housing);

  // Satin brushed aluminum top faceplate inlay
  const topPlate = new THREE.Mesh(
    trackers.trackGeo(
      new RoundedBoxGeometry(boxW - 0.032, 0.008, boxD - 0.032, 2, 0.003),
    ),
    mats.chassisMidMat,
  );
  topPlate.position.set(0, boxH + 0.005, 0);
  group.add(topPlate);

  // Front accent aluminum rail
  const trimBar = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(boxW - 0.01, 0.012, 0.01)),
    mats.brushedAluminumMat,
  );
  trimBar.position.set(0, 0.022, boxD / 2 + 0.002);
  group.add(trimBar);

  // Dust washer + pivoting ball-top arcade lever on left side of deck
  const dustWasher = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.052, 0.056, 0.006, 20)),
    mats.bezelInnerMat,
  );
  dustWasher.position.set(-0.105, boxH + 0.011, 0.005);
  group.add(dustWasher);

  const stickPivot = new THREE.Group();
  stickPivot.position.set(-0.105, boxH + 0.006, 0.005);
  group.add(stickPivot);

  const shaft = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.115, 14)),
    mats.brushedAluminumMat,
  );
  shaft.position.set(0, 0.058, 0);
  shaft.castShadow = enableShadows;
  stickPivot.add(shaft);

  const ballTopMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F4F4F0',
      roughness: 0.18,
      metalness: 0.14,
    }),
  );
  const ballTop = new THREE.Mesh(
    trackers.trackGeo(new THREE.SphereGeometry(0.038, 18, 14)),
    ballTopMat,
  );
  ballTop.position.set(0, 0.122, 0);
  ballTop.castShadow = enableShadows;
  stickPivot.add(ballTop);

  // 4 convex arcade push-buttons (2 primary crisp-ivory + 2 muted slate)
  const buttonRimGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.032, 0.035, 0.008, 18));
  const buttonCapGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.026, 0.027, 0.016, 18));
  const primaryBtnMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#EAEAE6',
      roughness: 0.28,
      metalness: 0.08,
    }),
  );
  const secondaryBtnMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#52525B',
      roughness: 0.36,
      metalness: 0.12,
    }),
  );

  const buttonRestY = boxH + 0.016;
  const buttonOffsets: Array<{ x: number; z: number; primary: boolean }> = [
    { x: 0.045, z: 0.042, primary: true }, // A / Jump / Fire
    { x: 0.125, z: 0.018, primary: true }, // B / Action
    { x: 0.055, z: -0.042, primary: false },
    { x: 0.135, z: -0.062, primary: false },
  ];

  const createdButtons: THREE.Mesh[] = [];
  for (const b of buttonOffsets) {
    const rim = new THREE.Mesh(buttonRimGeo, mats.bezelInnerMat);
    rim.position.set(b.x, boxH + 0.01, b.z);
    group.add(rim);

    const cap = new THREE.Mesh(
      buttonCapGeo,
      b.primary ? primaryBtnMat : secondaryBtnMat,
    );
    cap.position.set(b.x, buttonRestY, b.z);
    group.add(cap);
    createdButtons.push(cap);
  }

  trackers.tagInteractive(group, {
    interactType: 'joystick',
    title: 'Mini Arcade Joystick',
    description: 'Synced with movement & jump keys once a disk boots',
  });
  trackers.addContactShadow(0.56, 0.74, 0.54, 0.40, 0.0068);

  return {
    group,
    stickPivot,
    actionButtonA: createdButtons[0],
    actionButtonB: createdButtons[1],
    buttonRestY,
  };
}

/**
 * Generates a high-resolution 1024×512 procedural full-color sticker collage wrap texture
 * faithfully reproducing the user's charcoal-olive AquaFlask from the two attached photos:
 * Front side: Dickies oval horseshoe, Batman yellow oval, BAPE ape silhouette, Palace triangle, Vans patch.
 * Back side: Levi's red batwing, Undefeated 5-strikes, $100 bill decal, The North Face half-dome,
 * vertical AquaFlask wordmark, and cold-droplet icon.
 */
function createAquaFlaskStickerTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Base powder-coated matte charcoal-olive stainless finish
    ctx.fillStyle = '#333936';
    ctx.fillRect(0, 0, w, h);

    // Subtle matte powder-coat micro-grain speckles
    let seed = 7731;
    for (let i = 0; i < 4200; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const gx = (seed >>> 16) % w;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const gy = (seed >>> 16) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // -----------------------------------------------------------------------
    // SIDE A (u: 0.05..0.48 — Photo 1: Dickies, Batman, BAPE, Palace, Vans)
    // -----------------------------------------------------------------------

    // 1. DICKIES oval horseshoe sticker (upper front)
    ctx.save();
    ctx.translate(250, 126);
    ctx.rotate(-0.04);
    // White vinyl border
    ctx.fillStyle = '#F7F7F4';
    ctx.beginPath();
    ctx.ellipse(0, 0, 108, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    // Red oval body
    ctx.fillStyle = '#C94435';
    ctx.beginPath();
    ctx.ellipse(0, 0, 96, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    // Golden horseshoe arc inside
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(0, 2, 38, Math.PI * 0.15, Math.PI * 1.85);
    ctx.stroke();
    // Classic purple/indigo ribbon across center
    ctx.fillStyle = '#4C4189';
    ctx.strokeStyle = '#F7F7F4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-104, -10);
    ctx.lineTo(104, -22);
    ctx.lineTo(94, 18);
    ctx.lineTo(-96, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bold italic white Dickies lettering
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'italic bold 36px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Dickies', 0, 3);
    ctx.restore();

    // 2. BATMAN yellow oval sticker (mid front)
    ctx.save();
    ctx.translate(310, 262);
    ctx.rotate(-0.06);
    ctx.fillStyle = '#F5F5F0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 96, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EBC818';
    ctx.beginPath();
    ctx.ellipse(0, 0, 88, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111114';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Sharp iconic bat silhouette
    ctx.fillStyle = '#111114';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(-7, -26);
    ctx.lineTo(-10, -14);
    ctx.lineTo(-28, -14);
    ctx.quadraticCurveTo(-50, -28, -76, -8);
    ctx.quadraticCurveTo(-54, 12, -36, 24);
    ctx.quadraticCurveTo(-24, 6, -14, 16);
    ctx.lineTo(0, 32);
    ctx.lineTo(14, 16);
    ctx.quadraticCurveTo(24, 6, 36, 24);
    ctx.quadraticCurveTo(54, 12, 76, -8);
    ctx.quadraticCurveTo(50, -28, 28, -14);
    ctx.lineTo(10, -14);
    ctx.lineTo(7, -26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. BAPE (Ape head silhouette) lower-left front
    ctx.save();
    ctx.translate(184, 398);
    ctx.rotate(-0.12);
    // White die-cut outline
    ctx.fillStyle = '#F7F7F4';
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 84, 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Black ape head silhouette
    ctx.fillStyle = '#121215';
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 72, 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Ape brow & muzzle cutouts in warm ivory
    ctx.fillStyle = '#ECECE8';
    ctx.beginPath();
    ctx.ellipse(8, -14, 24, 9, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-2, 16, 20, 22, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#121215';
    ctx.fillRect(-10, 12, 6, 4);
    ctx.fillRect(2, 12, 6, 4);
    ctx.fillRect(-8, 24, 14, 4);
    ctx.restore();

    // 4. VANS red skateboard heel patch (mid-right front)
    ctx.save();
    ctx.translate(415, 344);
    ctx.rotate(-0.62);
    ctx.fillStyle = '#F7F7F4';
    ctx.fillRect(-52, -22, 104, 44);
    ctx.fillStyle = '#C93B2B';
    ctx.fillRect(-46, -16, 92, 32);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OFF THE WALL', 0, 1);
    ctx.restore();

    // 5. PALACE geometric red/blue/white triangle (lower-right front)
    ctx.save();
    ctx.translate(362, 434);
    ctx.rotate(0.18);
    ctx.fillStyle = '#F7F7F4';
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(62, 44);
    ctx.lineTo(-62, 44);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(-4, -46);
    ctx.lineTo(-46, 32);
    ctx.stroke();
    ctx.strokeStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-46, 32);
    ctx.lineTo(46, 32);
    ctx.stroke();
    ctx.strokeStyle = '#18181B';
    ctx.beginPath();
    ctx.moveTo(46, 32);
    ctx.lineTo(-4, -46);
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------------
    // SIDE B (u: 0.52..0.98 — Photo 2: Levi's, Undefeated, $100 Bill, TNF, AquaFlask)
    // -----------------------------------------------------------------------

    // 6. Vertical "AquaFlask" printed brand mark + cold droplet icon (left edge of back side)
    ctx.save();
    ctx.translate(580, 174);
    ctx.strokeStyle = '#E8ECEA';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(22, 4, 0, 22);
    ctx.quadraticCurveTo(-22, 4, 0, -24);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 4, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(580, 442);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#E4E8E6';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('AquaFlask', 0, 0);
    ctx.restore();

    // 7. LEVI'S red batwing sticker (upper back)
    ctx.save();
    ctx.translate(808, 128);
    ctx.rotate(-0.04);
    ctx.fillStyle = '#F7F7F4';
    ctx.beginPath();
    ctx.moveTo(-112, -52);
    ctx.lineTo(112, -52);
    ctx.lineTo(94, 48);
    ctx.quadraticCurveTo(46, 26, 0, 50);
    ctx.quadraticCurveTo(-46, 26, -94, 48);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#D93B2C';
    ctx.beginPath();
    ctx.moveTo(-102, -42);
    ctx.lineTo(102, -42);
    ctx.lineTo(86, 38);
    ctx.quadraticCurveTo(42, 18, 0, 40);
    ctx.quadraticCurveTo(-42, 18, -86, 38);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText("Levi's", 0, -2);
    ctx.restore();

    // 8. Vintage $100 BILL tilted banknote sticker (mid-left back)
    ctx.save();
    ctx.translate(658, 304);
    ctx.rotate(1.36);
    ctx.fillStyle = '#F2EFE4';
    ctx.fillRect(-84, -42, 168, 84);
    ctx.strokeStyle = '#4B5546';
    ctx.lineWidth = 4;
    ctx.strokeRect(-74, -32, 148, 64);
    ctx.fillStyle = '#D6D3C1';
    ctx.fillRect(-68, -26, 136, 52);
    // Oval portrait center
    ctx.fillStyle = '#3B4237';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E5E2D3';
    ctx.beginPath();
    ctx.arc(0, -3, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2B3128';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('100', -64, -10);
    ctx.fillText('100', 36, 20);
    ctx.restore();

    // 9. UNDEFEATED bold 5-strikes sticker (mid-right back)
    ctx.save();
    ctx.translate(888, 286);
    ctx.fillStyle = '#F7F7F4';
    ctx.fillRect(-74, -68, 148, 136);
    ctx.fillStyle = '#111114';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(-58 + i * 32, -56, 20, 112);
    }
    // Diagonal fifth strike across the 4 bars
    ctx.save();
    ctx.rotate(-0.46);
    ctx.fillRect(-74, -12, 148, 24);
    ctx.restore();
    ctx.restore();

    // 10. THE NORTH FACE red half-dome sticker (lower back)
    ctx.save();
    ctx.translate(766, 444);
    ctx.rotate(-0.04);
    ctx.fillStyle = '#F7F7F4';
    ctx.fillRect(-102, -46, 204, 92);
    ctx.fillStyle = '#D93B2C';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('THE', 12, -22);
    ctx.fillText('NORTH', 12, 0);
    ctx.fillText('FACE', 12, 22);
    // Iconic 3 concentric red quarter-arcs
    ctx.strokeStyle = '#D93B2C';
    ctx.lineWidth = 8;
    for (const r of [16, 30, 44]) {
      ctx.beginPath();
      ctx.arc(24, 30, r, -Math.PI / 2, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a subtle chevron-and-vertical grip texture for the AquaFlask ribbed chug lid.
 */
function createLidGripTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#535655';
    ctx.fillRect(0, 0, 512, 64);
    ctx.strokeStyle = '#383B3A';
    ctx.lineWidth = 4;
    for (let x = 8; x < 512; x += 14) {
      ctx.beginPath();
      if (x % 128 < 42) {
        // Chevron grip ribs matching the AquaFlask chug lid
        ctx.moveTo(x, 12);
        ctx.lineTo(x + 8, 52);
      } else {
        ctx.moveTo(x, 12);
        ctx.lineTo(x, 52);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the 7-part 3D AquaFlask asset faithfully copying the user's charcoal-olive bottle:
 * matte gray silicone boot, sticker-wrapped powder-coated stainless body, tapered shoulder,
 * stainless lip ring, ribbed chug-lid, twist spout cap, and hinged carry loop handle.
 */
export function buildAquaFlask(
  mats: DeskPropMaterials,
  trackers: Trackers,
  enableShadows: boolean,
  maxAnisotropy = 8,
): AquaFlaskRig {
  const group = new THREE.Group();
  const restRotationY = -0.34; // Showcases front Dickies / Batman / BAPE stickers cleanly
  group.position.set(1.16, 0, 0.80);
  group.rotation.y = restRotationY;

  const bootMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#63615F',
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const flaskSteelMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#343A37',
      roughness: 0.56,
      metalness: 0.24,
    }),
  );

  const stickerTex = trackers.trackTex(
    createAquaFlaskStickerTexture(maxAnisotropy),
  );
  const stickerBodyMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      map: stickerTex,
      roughness: 0.44,
      metalness: 0.14,
    }),
  );

  const lidGripTex = trackers.trackTex(createLidGripTexture(maxAnisotropy));
  const lidBaseMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      map: lidGripTex,
      color: '#A1A4A3',
      roughness: 0.66,
      metalness: 0.08,
    }),
  );

  const lidTopMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#545655',
      roughness: 0.64,
      metalness: 0.08,
    }),
  );

  // 1. Protective gray silicone bottom boot (grounded flush at y = 0)
  const bootProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.072, 0.0),
    new THREE.Vector2(0.083, 0.012),
    new THREE.Vector2(0.085, 0.095),
    new THREE.Vector2(0.081, 0.098),
  ];
  const bootMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.LatheGeometry(bootProfile, 28)),
    bootMat,
  );
  bootMesh.castShadow = enableShadows;
  bootMesh.receiveShadow = enableShadows;
  group.add(bootMesh);

  // 2. Main cylindrical sticker-wrapped insulated stainless body
  const bodyMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.081, 0.081, 0.275, 32, 1, true)),
    stickerBodyMat,
  );
  bodyMesh.position.set(0, 0.096 + 0.1375, 0);
  bodyMesh.castShadow = enableShadows;
  bodyMesh.receiveShadow = enableShadows;
  group.add(bodyMesh);

  // 3. Tapered powder-coated bottle shoulder & recessed neck collar
  const shoulderProfile = [
    new THREE.Vector2(0.081, 0.0),
    new THREE.Vector2(0.080, 0.012),
    new THREE.Vector2(0.071, 0.028),
    new THREE.Vector2(0.068, 0.036),
    new THREE.Vector2(0.072, 0.042),
  ];
  const shoulderMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.LatheGeometry(shoulderProfile, 28)),
    flaskSteelMat,
  );
  shoulderMesh.position.set(0, 0.371, 0);
  shoulderMesh.castShadow = enableShadows;
  group.add(shoulderMesh);

  // 4. Thin brushed-metal neck accent ring
  const neckRing = new THREE.Mesh(
    trackers.trackGeo(new THREE.TorusGeometry(0.070, 0.003, 8, 28)),
    mats.brushedAluminumMat,
  );
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.set(0, 0.409, 0);
  group.add(neckRing);

  // 5. Wide ribbed chug-lid base collar
  const lidCollar = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.082, 0.080, 0.046, 30, 1, true)),
    lidBaseMat,
  );
  lidCollar.position.set(0, 0.434, 0);
  lidCollar.castShadow = enableShadows;
  group.add(lidCollar);

  const lidTopCap = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.074, 0.082, 0.018, 28)),
    lidTopMat,
  );
  lidTopCap.position.set(0, 0.464, 0);
  lidTopCap.castShadow = enableShadows;
  group.add(lidTopCap);

  // 6. Offset twist-off drinking spout cap (two-tier chug spout silhouette)
  const spoutNeck = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.044, 0.049, 0.022, 22)),
    lidTopMat,
  );
  spoutNeck.position.set(-0.014, 0.480, 0);
  group.add(spoutNeck);

  const spoutCap = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.039, 0.043, 0.042, 22)),
    lidTopMat,
  );
  spoutCap.position.set(-0.014, 0.506, 0);
  spoutCap.castShadow = enableShadows;
  group.add(spoutCap);

  // Spout bridge connecting hinge side to drinking cap
  const hingeBridge = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.082, 0.015, 0.036)),
    lidTopMat,
  );
  hingeBridge.position.set(0.034, 0.474, 0);
  group.add(hingeBridge);

  // 7. Hinged side carry loop handle drooping cleanly along upper right shoulder
  const loopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.075, 0.472, -0.014),
    new THREE.Vector3(0.112, 0.422, -0.016),
    new THREE.Vector3(0.116, 0.354, 0.0),
    new THREE.Vector3(0.112, 0.422, 0.016),
    new THREE.Vector3(0.075, 0.472, 0.014),
  ]);
  const carryLoop = new THREE.Mesh(
    trackers.trackGeo(new THREE.TubeGeometry(loopCurve, 22, 0.0085, 8, false)),
    lidTopMat,
  );
  carryLoop.castShadow = enableShadows;
  group.add(carryLoop);

  // Invisible touch-friendly cylindrical hit proxy (0 GPU draw calls) for reliable mobile & desktop taps
  const hitProxy = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.54, 12)),
    trackers.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitProxy.position.set(0, 0.27, 0);
  group.add(hitProxy);

  trackers.tagInteractive(group, {
    interactType: 'aquaflask',
    title: 'AquaFlask · Stickered Edition',
    description: 'Studio hydration · Click to spin 180° & inspect stickers',
  });
  trackers.addContactShadow(1.16, 0.80, 0.28, 0.28);

  return { group, restRotationY };
}

/**
 * Builds a clean vintage-inspired open flip-top 3.5" floppy storage case
 * on the left side of the desk holding all 7 arcade disks upright in stepped slots.
 */
export function buildFlipTopFloppyCase(
  mats: DeskPropMaterials,
  trackers: Trackers,
  enableShadows: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-1.66, 0, 0.06);
  group.rotation.y = 0.24;

  const outerW = 0.46;
  const outerD = 0.88;
  const wallT = 0.024;
  const sideH = 0.16;

  // Base floor
  const floor = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(outerW, 0.026, outerD)),
    mats.darkMetalMat,
  );
  floor.position.set(0, 0.013, 0);
  floor.castShadow = enableShadows;
  floor.receiveShadow = enableShadows;
  group.add(floor);

  // Subtle stepped internal terrace riser toward the back so every disk's label peaks cleanly
  const rearRiser = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(outerW - wallT * 2 - 0.01, 0.036, 0.42)),
    mats.bezelInnerMat,
  );
  rearRiser.position.set(0, 0.044, -0.18);
  group.add(rearRiser);

  // Side walls (left & right)
  const sideWallGeo = trackers.trackGeo(
    new RoundedBoxGeometry(wallT, sideH, outerD, 2, 0.005),
  );
  const leftWall = new THREE.Mesh(sideWallGeo, mats.chassisDarkMat);
  leftWall.position.set(-outerW / 2 + wallT / 2, sideH / 2 + 0.01, 0);
  leftWall.castShadow = enableShadows;
  leftWall.receiveShadow = enableShadows;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, mats.chassisDarkMat);
  rightWall.position.set(outerW / 2 - wallT / 2, sideH / 2 + 0.01, 0);
  rightWall.castShadow = enableShadows;
  rightWall.receiveShadow = enableShadows;
  group.add(rightWall);

  // Lower front lip + brushed aluminum thumb latch bar
  const frontWall = new THREE.Mesh(
    trackers.trackGeo(new RoundedBoxGeometry(outerW, 0.105, wallT, 2, 0.005)),
    mats.chassisDarkMat,
  );
  frontWall.position.set(0, 0.062, outerD / 2 - wallT / 2);
  frontWall.castShadow = enableShadows;
  group.add(frontWall);

  const frontClasp = new THREE.Mesh(
    trackers.trackGeo(new RoundedBoxGeometry(0.11, 0.022, 0.012, 2, 0.003)),
    mats.brushedAluminumMat,
  );
  frontClasp.position.set(0, 0.092, outerD / 2 + 0.004);
  group.add(frontClasp);

  // Taller rear spine wall + brushed aluminum hinge pin
  const backWall = new THREE.Mesh(
    trackers.trackGeo(new RoundedBoxGeometry(outerW, 0.20, wallT, 2, 0.005)),
    mats.chassisMidMat,
  );
  backWall.position.set(0, 0.11, -outerD / 2 + wallT / 2);
  backWall.castShadow = enableShadows;
  group.add(backWall);

  const hingePin = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, outerW + 0.01, 12)),
    mats.brushedAluminumMat,
  );
  hingePin.rotation.z = Math.PI / 2;
  hingePin.position.set(0, 0.206, -outerD / 2 + 0.008);
  group.add(hingePin);

  // Open smoked-acrylic flip-top cover resting cleanly backward on rear hinge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.206, -outerD / 2 + 0.008);
  // Open backward past vertical (-104°) so it frames the case without obstructing any disk
  lidPivot.rotation.x = -1.82;

  const smokedAcrylicMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1C1C22',
      roughness: 0.22,
      metalness: 0.12,
      transparent: true,
      opacity: 0.72,
    }),
  );

  const lidTop = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(outerW, 0.018, outerD - 0.02)),
    smokedAcrylicMat,
  );
  lidTop.position.set(0, 0.068, (outerD - 0.02) / 2);
  lidPivot.add(lidTop);

  // Crisp structural frame rails on the flip-top cover
  const lidRailGeo = trackers.trackGeo(new THREE.BoxGeometry(0.016, 0.068, outerD - 0.02));
  const lidLeftRail = new THREE.Mesh(lidRailGeo, mats.chassisMidMat);
  lidLeftRail.position.set(-outerW / 2 + 0.008, 0.034, (outerD - 0.02) / 2);
  lidPivot.add(lidLeftRail);

  const lidRightRail = new THREE.Mesh(lidRailGeo, mats.chassisMidMat);
  lidRightRail.position.set(outerW / 2 - 0.008, 0.034, (outerD - 0.02) / 2);
  lidPivot.add(lidRightRail);

  const lidFrontLip = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(outerW, 0.068, 0.016)),
    mats.chassisMidMat,
  );
  lidFrontLip.position.set(0, 0.034, outerD - 0.028);
  lidPivot.add(lidFrontLip);

  group.add(lidPivot);
  trackers.addContactShadow(-1.66, 0.06, 0.66, 1.06);

  return group;
}

/**
 * Builds a thin matte charcoal wool-felt studio desk mat framing the mechanical keyboard
 * and mini arcade joystick cleanly.
 */
export function buildStudioDeskMat(
  trackers: Trackers,
  enableShadows: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-0.04, 0, 0.73);

  const matFelt = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#19191E',
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  const matTrim = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2A2A32',
      roughness: 0.86,
      metalness: 0.04,
    }),
  );

  // Subtle perimeter stitched edge bezel
  const trimBase = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(1.94, 0.004, 0.56)),
    matTrim,
  );
  trimBase.position.set(0, 0.002, 0);
  trimBase.receiveShadow = enableShadows;
  group.add(trimBase);

  // Main matte felt surface sitting slightly proud inside the border
  const feltTop = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(1.91, 0.004, 0.53)),
    matFelt,
  );
  feltTop.position.set(0, 0.0036, 0);
  feltTop.receiveShadow = enableShadows;
  group.add(feltTop);

  return group;
}

/**
 * Builds a low-poly matte ceramic studio coffee mug with dark espresso surface & C-handle.
 */
export function buildCeramicMug(
  trackers: Trackers,
  enableShadows: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-1.19, 0, 0.78);
  group.rotation.y = 0.58;

  const ceramicMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#232328',
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  const espressoMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#18110E',
      roughness: 0.16,
      metalness: 0.12,
    }),
  );

  // Hollow sculpted stoneware vessel profile (LatheGeometry keeps poly count crisp & minimal)
  const mugProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.075, 0.012),
    new THREE.Vector2(0.077, 0.162),
    new THREE.Vector2(0.073, 0.172),
    new THREE.Vector2(0.065, 0.172),
    new THREE.Vector2(0.063, 0.135),
    new THREE.Vector2(0.0, 0.135),
  ];
  const mugBody = new THREE.Mesh(
    trackers.trackGeo(new THREE.LatheGeometry(mugProfile, 22)),
    ceramicMat,
  );
  mugBody.castShadow = enableShadows;
  mugBody.receiveShadow = enableShadows;
  group.add(mugBody);

  // Recessed dark espresso disc
  const coffeeDisc = new THREE.Mesh(
    trackers.trackGeo(new THREE.CircleGeometry(0.063, 20)),
    espressoMat,
  );
  coffeeDisc.rotation.x = -Math.PI / 2;
  coffeeDisc.position.set(0, 0.142, 0);
  group.add(coffeeDisc);

  // Ceramic C-handle oriented neatly to the side
  const handle = new THREE.Mesh(
    trackers.trackGeo(new THREE.TorusGeometry(0.044, 0.011, 8, 16, Math.PI)),
    ceramicMat,
  );
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-0.074, 0.088, 0);
  handle.castShadow = enableShadows;
  group.add(handle);

  trackers.addContactShadow(-1.19, 0.78, 0.24, 0.24);
  return group;
}

/**
 * Builds a minimalist monochrome linen studio notebook with off-white page edges,
 * elastic closure band, and machined aluminum pen resting diagonally on top.
 */
export function buildStudioNotebook(
  mats: DeskPropMaterials,
  trackers: Trackers,
  enableShadows: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-1.66, 0, 0.88);
  group.rotation.y = 0.16;

  const coverMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1E1E24',
      roughness: 0.88,
      metalness: 0.03,
    }),
  );
  const pagesMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E4E4E7',
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const w = 0.44;
  const d = 0.32;

  // Bottom cover
  const bottomCover = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(w, 0.005, d)),
    coverMat,
  );
  bottomCover.position.set(0, 0.0025, 0);
  bottomCover.castShadow = enableShadows;
  bottomCover.receiveShadow = enableShadows;
  group.add(bottomCover);

  // Crisp off-white page block slightly inset from front/top/bottom edges
  const pageBlock = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(w - 0.016, 0.022, d - 0.014)),
    pagesMat,
  );
  pageBlock.position.set(0.004, 0.016, 0);
  pageBlock.receiveShadow = enableShadows;
  group.add(pageBlock);

  // Top cover
  const topCover = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(w, 0.005, d)),
    coverMat,
  );
  topCover.position.set(0, 0.0295, 0);
  topCover.castShadow = enableShadows;
  topCover.receiveShadow = enableShadows;
  group.add(topCover);

  // Elastic band strap near right edge
  const elasticBand = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.016, 0.034, d + 0.004)),
    mats.bezelInnerMat,
  );
  elasticBand.position.set(w / 2 - 0.055, 0.016, 0);
  group.add(elasticBand);

  // Machined brushed-aluminum pen resting diagonally across the notebook cover
  const penGroup = new THREE.Group();
  penGroup.position.set(-0.02, 0.04, 0.01);
  penGroup.rotation.y = 0.52;

  const penBarrel = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.0075, 0.0075, 0.24, 10)),
    mats.brushedAluminumMat,
  );
  penBarrel.rotation.z = Math.PI / 2;
  penBarrel.castShadow = enableShadows;
  penGroup.add(penBarrel);

  const penTip = new THREE.Mesh(
    trackers.trackGeo(new THREE.ConeGeometry(0.0075, 0.028, 10)),
    mats.darkMetalMat,
  );
  penTip.rotation.z = -Math.PI / 2;
  penTip.position.set(0.134, 0, 0);
  penGroup.add(penTip);

  const penClip = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.065, 0.004, 0.004)),
    mats.darkMetalMat,
  );
  penClip.position.set(-0.065, 0.009, 0);
  penGroup.add(penClip);

  group.add(penGroup);

  trackers.addContactShadow(-1.66, 0.88, 0.54, 0.42);
  return group;
}

// ============================================================================
// PROCEDURAL MATTE WALNUT WOOD-GRAIN DESK TEXTURE
// ============================================================================

export function createWalnutDeskTexture(
  maxAnisotropy = 8,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich dark stained charcoal-walnut base
    ctx.fillStyle = '#1B1715';
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal butcher-block walnut plank tonal bands
    const plankCount = 6;
    const plankH = h / plankCount;
    const tones = ['#1D1815', '#191513', '#201B17', '#1B1714', '#1F1916', '#181412'];
    for (let p = 0; p < plankCount; p++) {
      ctx.fillStyle = tones[p % tones.length];
      ctx.fillRect(0, p * plankH, w, plankH);
      // Hairline plank join seam
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(0, p * plankH, w, 1.5);
    }

    // Organic flowing dark walnut wood-grain fibers
    let seed = 4129;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed >>> 16) / 65536;
    };

    for (let i = 0; i < 420; i++) {
      const yBase = nextRand() * h;
      const amp = 1.5 + nextRand() * 4.5;
      const freq = 0.004 + nextRand() * 0.01;
      const phase = nextRand() * Math.PI * 2;
      const isLight = nextRand() > 0.48;
      ctx.strokeStyle = isLight
        ? `rgba(74, 58, 46, ${(0.07 + nextRand() * 0.1).toFixed(3)})`
        : `rgba(8, 6, 5, ${(0.12 + nextRand() * 0.14).toFixed(3)})`;
      ctx.lineWidth = 0.8 + nextRand() * 1.8;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = yBase + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// REALISTIC ARTICULATED ARCHITECT SPRING-ARM LAMP + VOLUMETRIC CONE + DUST MOTES
// ============================================================================

export interface ArchitectLampRig {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  innerShadeMat: THREE.MeshStandardMaterial;
  beamMaterial: THREE.ShaderMaterial;
  dustMaterial: THREE.ShaderMaterial;
  dustPoints: THREE.Points;
  lampHeadWorldPos: THREE.Vector3;
  lampTargetWorldPos: THREE.Vector3;
}

export function buildArchitectLamp(
  mats: DeskPropMaterials,
  trackers: Trackers,
  enableShadows: boolean,
): ArchitectLampRig {
  const group = new THREE.Group();
  group.position.set(1.98, 0, -0.58);
  // Positive Y rotation swings local -X forward (+Z) and left (-X) over the workbench
  group.rotation.y = 0.56;

  const castIronMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1A1A1F',
      roughness: 0.42,
      metalness: 0.72,
    }),
  );
  const springSteelMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#A1A1AA',
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const innerShadeMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FAF4E8',
      emissive: new THREE.Color('#FFDDA8'),
      emissiveIntensity: 1.4,
      roughness: 0.52,
      metalness: 0.05,
      side: THREE.BackSide,
    }),
  );
  const bulbMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFF9EC',
      emissive: new THREE.Color('#FFE0A8'),
      emissiveIntensity: 2.8,
      roughness: 0.14,
      metalness: 0.0,
    }),
  );
  const brassAccentMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#B89548',
      roughness: 0.34,
      metalness: 0.82,
    }),
  );

  // 1. Weighted stepped cast-iron architect desk base + tactile rotary dimmer knob
  const baseLower = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.22, 0.245, 0.032, 28)),
    castIronMat,
  );
  baseLower.position.set(0, 0.016, 0);
  baseLower.castShadow = enableShadows;
  baseLower.receiveShadow = enableShadows;
  group.add(baseLower);

  const baseUpper = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.165, 0.195, 0.022, 24)),
    castIronMat,
  );
  baseUpper.position.set(0, 0.042, 0);
  baseUpper.castShadow = enableShadows;
  group.add(baseUpper);

  const dimmerKnob = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 0.018, 16)),
    brassAccentMat,
  );
  dimmerKnob.position.set(-0.145, 0.044, 0.08);
  group.add(dimmerKnob);

  // Rotating vertical stem mount
  const stem = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 0.11, 14)),
    mats.brushedAluminumMat,
  );
  stem.position.set(0, 0.10, 0);
  group.add(stem);

  // 2. Twin parallel lower architect arm rods from stem (0, 0.13, 0) to elbow (0.16, 0.82, 0)
  const lowerRodGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.72, 10));
  for (const offset of [
    { x: 0.055, z: -0.022 },
    { x: 0.105, z: 0.022 },
  ]) {
    const rod = new THREE.Mesh(lowerRodGeo, castIronMat);
    rod.position.set(offset.x, 0.475, offset.z);
    rod.rotation.z = -0.225;
    rod.castShadow = enableShadows;
    group.add(rod);
  }

  // Visible twin steel tension springs flanking the lower arm linkage
  const springGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 10));
  for (const sz of [-0.032, 0.032]) {
    const spring = new THREE.Mesh(springGeo, springSteelMat);
    spring.position.set(0.04, 0.28, sz);
    spring.rotation.z = -0.34;
    group.add(spring);
  }

  // Machined elbow pivot yoke + knurled aluminum locking knob
  const elbowHub = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.078, 14)),
    mats.brushedAluminumMat,
  );
  elbowHub.rotation.x = Math.PI / 2;
  elbowHub.position.set(0.16, 0.82, 0);
  group.add(elbowHub);

  const elbowKnob = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 14)),
    brassAccentMat,
  );
  elbowKnob.rotation.x = Math.PI / 2;
  elbowKnob.position.set(0.16, 0.82, 0.048);
  group.add(elbowKnob);

  // 3. Twin parallel upper cantilever arm rods reaching forward-left to wrist (-0.54, 1.36, 0)
  const upperRodGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.89, 10));
  for (const sz of [-0.02, 0.02]) {
    const rod = new THREE.Mesh(upperRodGeo, castIronMat);
    rod.position.set(-0.19, 1.09, sz);
    rod.rotation.z = 0.91;
    rod.castShadow = enableShadows;
    group.add(rod);
  }

  // Upper tension spring
  const upperSpring = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 10)),
    springSteelMat,
  );
  upperSpring.position.set(0.0, 0.96, 0);
  upperSpring.rotation.z = 0.82;
  group.add(upperSpring);

  // Wrist pivot joint + knurled thumbscrew
  const wristHub = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.068, 12)),
    mats.brushedAluminumMat,
  );
  wristHub.rotation.x = Math.PI / 2;
  wristHub.position.set(-0.54, 1.36, 0);
  group.add(wristHub);

  // 4. Sculpted Parabolic Architect Shade (LatheGeometry with matte-black exterior & warm white reflective interior)
  const shadeGroup = new THREE.Group();
  shadeGroup.position.set(-0.62, 1.28, 0);
  shadeGroup.rotation.z = -0.44;

  const shadeProfile = [
    new THREE.Vector2(0.002, 0.20),
    new THREE.Vector2(0.055, 0.195),
    new THREE.Vector2(0.072, 0.155),
    new THREE.Vector2(0.095, 0.095),
    new THREE.Vector2(0.165, 0.005),
    new THREE.Vector2(0.245, -0.105),
    new THREE.Vector2(0.255, -0.118),
  ];
  const shadeOuterGeo = trackers.trackGeo(new THREE.LatheGeometry(shadeProfile, 28));
  const shadeOuterMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#19191E',
      roughness: 0.34,
      metalness: 0.68,
      side: THREE.FrontSide,
    }),
  );
  const shadeOuter = new THREE.Mesh(shadeOuterGeo, shadeOuterMat);
  shadeOuter.castShadow = enableShadows;
  shadeGroup.add(shadeOuter);

  // Warm reflective white interior lining (BackSide of same profile!)
  const shadeInner = new THREE.Mesh(shadeOuterGeo, innerShadeMat);
  shadeGroup.add(shadeInner);

  // Ventilated brass/aluminum top heatsink finial cap
  const finialCap = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.044, 0.058, 0.055, 16)),
    mats.brushedAluminumMat,
  );
  finialCap.position.set(0, 0.215, 0);
  shadeGroup.add(finialCap);

  // Visible warm Edison filament bulb tucked neatly inside the shade
  const bulbMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.SphereGeometry(0.058, 16, 14)),
    bulbMat,
  );
  bulbMesh.scale.set(0.92, 1.18, 0.92);
  bulbMesh.position.set(0, -0.02, 0);
  shadeGroup.add(bulbMesh);

  // 5. Fresnel-faded Volumetric Warm Light Cone projecting smoothly down from the shade mouth
  const beamHeight = 1.65;
  const beamGeo = trackers.trackGeo(
    new THREE.CylinderGeometry(0.23, 0.92, beamHeight, 32, 1, true),
  );
  const beamMaterial = trackers.trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color('#FFE0B0') },
        uOpacity: { value: 0.14 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPosition.xyz;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          // Vertical soft falloff: strongest near shade mouth (vUv.y = 1), smoothly fades to 0 near desk
          float verticalFade = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
          // Soft Fresnel edge fade so cone silhouette never looks like a hard plastic triangle
          float ndotv = abs(dot(normalize(vNormal), normalize(vViewPos)));
          float edgeFade = pow(ndotv, 1.65);
          float alpha = verticalFade * edgeFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    }),
  );
  const beamCone = new THREE.Mesh(beamGeo, beamMaterial);
  beamCone.position.set(0, -0.11 - beamHeight / 2, 0);
  beamCone.renderOrder = 3;
  // Never raycast the translucent volumetric beam cone
  beamCone.raycast = () => {};
  shadeGroup.add(beamCone);

  group.add(shadeGroup);

  // 6. Subtle Warm Floating Dust Motes suspended inside the architect lamp's beam zone
  const dustCount = 64;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustPhases = new Float32Array(dustCount);
  let seed = 8813;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed >>> 16) / 65536;
  };
  for (let i = 0; i < dustCount; i++) {
    // Cluster gently in the illuminated desk airspace between x ∈ [0.1, 1.75], y ∈ [0.14, 1.32], z ∈ [-0.55, 0.72]
    dustPositions[i * 3 + 0] = 0.08 + rand() * 1.68;
    dustPositions[i * 3 + 1] = 0.14 + rand() * 1.15;
    dustPositions[i * 3 + 2] = -0.52 + rand() * 1.24;
    dustPhases[i] = rand() * Math.PI * 2;
  }
  const dustGeo = trackers.trackGeo(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhases, 1));

  const dustMaterial = trackers.trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.42 },
        uColor: { value: new THREE.Color('#FFE6BA') },
      },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        varying float vTwinkle;
        void main() {
          vec3 p = position;
          p.y += sin(uTime * 0.42 + aPhase) * 0.045;
          p.x += cos(uTime * 0.31 + aPhase * 1.3) * 0.032;
          vTwinkle = 0.55 + 0.45 * sin(uTime * 1.2 + aPhase * 2.1);
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(12.0 / -mvPosition.z, 1.5, 4.2);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.08, d);
          gl_FragColor = vec4(uColor, soft * vTwinkle * uOpacity);
        }
      `,
    }),
  );
  const dustPoints = new THREE.Points(dustGeo, dustMaterial);
  dustPoints.raycast = () => {};

  // Tag only physical lamp hardware (exclude volumetric cone) as clickable
  trackers.tagInteractive(group, {
    interactType: 'lamp',
    title: 'Architect Spring-Arm Lamp',
    description: 'Click to cycle dimmer: Bright · Warm Desk Pool · Off',
  });
  trackers.addContactShadow(1.98, -0.58, 0.56, 0.56);

  group.updateMatrixWorld(true);
  const lampHeadWorldPos = new THREE.Vector3(0, -0.06, 0).applyMatrix4(
    shadeGroup.matrixWorld,
  );
  const lampTargetWorldPos = new THREE.Vector3(0.22, 0.06, 0.24);

  return {
    group,
    bulbMat,
    innerShadeMat,
    beamMaterial,
    dustMaterial,
    dustPoints,
    lampHeadWorldPos,
    lampTargetWorldPos,
  };
}

// ============================================================================
// FLOATING DARK-WALNUT COLLECTOR'S WALL SHELF
// ============================================================================

export function buildFloatingWallShelf(
  mats: DeskPropMaterials,
  trackers: Trackers,
  enableShadows: boolean,
): THREE.Group {
  const group = new THREE.Group();
  // Mounted flush against back wall (z = -1.32) cleanly above the flip-top floppy case
  group.position.set(-1.66, 0.92, -1.10);

  const walnutShelfMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3A2519',
      roughness: 0.58,
      metalness: 0.06,
    }),
  );

  const plank = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(1.26, 0.044, 0.40)),
    walnutShelfMat,
  );
  plank.castShadow = enableShadows;
  plank.receiveShadow = enableShadows;
  group.add(plank);

  // Subtle matte-steel hidden L-brackets bolted into the wall underneath
  const bracketVGeo = trackers.trackGeo(new THREE.BoxGeometry(0.028, 0.14, 0.014));
  const bracketHGeo = trackers.trackGeo(new THREE.BoxGeometry(0.028, 0.014, 0.28));
  for (const bx of [-0.46, 0.46]) {
    const bv = new THREE.Mesh(bracketVGeo, mats.darkMetalMat);
    bv.position.set(bx, -0.09, -0.19);
    group.add(bv);

    const bh = new THREE.Mesh(bracketHGeo, mats.darkMetalMat);
    bh.position.set(bx, -0.028, -0.06);
    group.add(bh);
  }

  return group;
}

// ============================================================================
// MINI STUDIO MONITOR SPEAKERS FLANKING THE CRT
// ============================================================================

export function buildStudioSpeakers(
  mats: DeskPropMaterials,
  trackers: Trackers,
  enableShadows: boolean,
): THREE.Group {
  const pairGroup = new THREE.Group();

  const wooferMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#46453C',
      roughness: 0.64,
      metalness: 0.18,
    }),
  );
  const tweeterMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#121216',
      roughness: 0.28,
      metalness: 0.24,
    }),
  );
  const ledMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: new THREE.Color('#E4E4E7'),
      emissiveIntensity: 1.1,
    }),
  );

  const placements = [
    { x: -1.08, z: -0.34, rotY: 0.22 },
    { x: 0.78, z: -0.60, rotY: -0.22 },
  ];

  const cabGeo = trackers.trackGeo(new THREE.BoxGeometry(0.24, 0.36, 0.22));
  const baffleGeo = trackers.trackGeo(new THREE.BoxGeometry(0.21, 0.33, 0.012));
  const wooferRimGeo = trackers.trackGeo(new THREE.TorusGeometry(0.068, 0.009, 8, 22));
  const wooferConeGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.066, 0.022, 0.018, 20));
  const wooferCapGeo = trackers.trackGeo(new THREE.SphereGeometry(0.02, 12, 10));
  const tweeterGeo = trackers.trackGeo(new THREE.SphereGeometry(0.024, 14, 10));
  const portGeo = trackers.trackGeo(new THREE.BoxGeometry(0.12, 0.016, 0.016));
  const ledGeo = trackers.trackGeo(new THREE.BoxGeometry(0.014, 0.008, 0.01));

  for (const p of placements) {
    const spk = new THREE.Group();
    spk.position.set(p.x, 0, p.z);
    spk.rotation.y = p.rotY;

    const cab = new THREE.Mesh(cabGeo, mats.chassisDarkMat);
    cab.position.set(0, 0.18, 0);
    cab.castShadow = enableShadows;
    cab.receiveShadow = enableShadows;
    spk.add(cab);

    const baffle = new THREE.Mesh(baffleGeo, mats.chassisMidMat);
    baffle.position.set(0, 0.18, 0.108);
    spk.add(baffle);

    // Lower woven woofer
    const rim = new THREE.Mesh(wooferRimGeo, mats.bezelInnerMat);
    rim.position.set(0, 0.125, 0.116);
    spk.add(rim);

    const cone = new THREE.Mesh(wooferConeGeo, wooferMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0, 0.125, 0.11);
    spk.add(cone);

    const cap = new THREE.Mesh(wooferCapGeo, mats.bezelInnerMat);
    cap.position.set(0, 0.125, 0.112);
    spk.add(cap);

    // Upper silk dome tweeter
    const tweeter = new THREE.Mesh(tweeterGeo, tweeterMat);
    tweeter.scale.set(1, 1, 0.5);
    tweeter.position.set(0, 0.272, 0.114);
    spk.add(tweeter);

    // Front bass-reflex port slot & power LED
    const port = new THREE.Mesh(portGeo, mats.bezelInnerMat);
    port.position.set(0, 0.036, 0.112);
    spk.add(port);

    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0.075, 0.036, 0.115);
    spk.add(led);

    pairGroup.add(spk);
    trackers.addContactShadow(p.x, p.z, 0.32, 0.30);
  }

  return pairGroup;
}

// ============================================================================
// SMALL POTTED TERRACOTTA SUCCULENT PLANT
// ============================================================================

export function buildPottedSucculent(
  trackers: Trackers,
  enableShadows: boolean,
): THREE.Group {
  const group = new THREE.Group();
  // Nestled cleanly near the warm architect lamp pool behind the work disk tray
  group.position.set(1.62, 0, -0.44);

  const terracottaMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#A95D42',
      roughness: 0.84,
      metalness: 0.02,
    }),
  );
  const soilMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2B221C',
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const leafDarkMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4F7759',
      roughness: 0.68,
      metalness: 0.02,
    }),
  );
  const leafLightMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7AA17F',
      roughness: 0.64,
      metalness: 0.02,
    }),
  );

  // Sculpted terracotta pot with flared top lip
  const potProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.058, 0.0),
    new THREE.Vector2(0.078, 0.115),
    new THREE.Vector2(0.084, 0.125),
    new THREE.Vector2(0.084, 0.145),
    new THREE.Vector2(0.072, 0.145),
    new THREE.Vector2(0.070, 0.122),
  ];
  const pot = new THREE.Mesh(
    trackers.trackGeo(new THREE.LatheGeometry(potProfile, 22)),
    terracottaMat,
  );
  pot.castShadow = enableShadows;
  pot.receiveShadow = enableShadows;
  group.add(pot);

  const soil = new THREE.Mesh(
    trackers.trackGeo(new THREE.CircleGeometry(0.072, 18)),
    soilMat,
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.set(0, 0.128, 0);
  group.add(soil);

  // Layered concentric rosette succulent petals (3 tiers)
  const leafGeo = trackers.trackGeo(new THREE.SphereGeometry(0.026, 10, 8));
  const tiers = [
    { count: 8, radius: 0.048, y: 0.145, tilt: 0.85, scale: [0.9, 0.42, 1.55], mat: leafDarkMat },
    { count: 7, radius: 0.032, y: 0.162, tilt: 0.56, scale: [0.78, 0.38, 1.3], mat: leafLightMat },
    { count: 5, radius: 0.016, y: 0.175, tilt: 0.28, scale: [0.62, 0.36, 0.95], mat: leafLightMat },
  ];

  for (let t = 0; t < tiers.length; t++) {
    const tier = tiers[t];
    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2 + t * 0.45;
      const leaf = new THREE.Mesh(leafGeo, tier.mat);
      leaf.scale.set(tier.scale[0], tier.scale[1], tier.scale[2]);
      leaf.position.set(Math.cos(a) * tier.radius, tier.y, Math.sin(a) * tier.radius);
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = tier.tilt;
      leaf.castShadow = enableShadows;
      group.add(leaf);
    }
  }

  trackers.addContactShadow(1.62, -0.44, 0.22, 0.22);
  return group;
}

// ============================================================================
// HAND-WRITTEN STUDIO STICKY NOTES ON CRT MONITOR BEZEL
// ============================================================================

function createStickyNoteTexture(
  bg: string,
  lines: string[],
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(1.6, 1.6);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 160, 160);
    // Subtle top adhesive band shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
    ctx.fillRect(0, 0, 160, 22);
    ctx.fillStyle = '#18181B';
    ctx.font = 'bold 19px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'top';
    lines.forEach((line, idx) => {
      ctx.fillText(line, 14, 34 + idx * 30);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function buildCrtStickyNotes(
  trackers: Trackers,
  maxAnisotropy = 2,
): THREE.Group {
  const group = new THREE.Group();

  // Positioned cleanly on the CRT monitor bezel frame corners (never blocking 4:3 glass!)
  const note1Tex = trackers.trackTex(
    createStickyNoteTexture(
      '#FEF08A',
      ['SHIP v2.6', '— PET LILO', '— COFFEE!'],
      maxAnisotropy,
    ),
  );
  const note1 = new THREE.Mesh(
    trackers.trackGeo(new THREE.PlaneGeometry(0.11, 0.11)),
    trackers.trackMat(
      new THREE.MeshStandardMaterial({ map: note1Tex, roughness: 0.9, metalness: 0.0 }),
    ),
  );
  // Lower-left CRT outer bezel corner (monitorX = -0.18, bezel front Z = -0.22 + 0.335 = 0.115)
  note1.position.set(-0.78, 0.22, 0.116);
  note1.rotation.z = 0.09;
  group.add(note1);

  const note2Tex = trackers.trackTex(
    createStickyNoteTexture(
      '#D9F99D',
      ['FAITH 87', 'HOLD SPACE', 'TO BANISH'],
      maxAnisotropy,
    ),
  );
  const note2 = new THREE.Mesh(
    trackers.trackGeo(new THREE.PlaneGeometry(0.105, 0.105)),
    trackers.trackMat(
      new THREE.MeshStandardMaterial({ map: note2Tex, roughness: 0.9, metalness: 0.0 }),
    ),
  );
  // Upper-right CRT bezel corner
  note2.position.set(0.43, 1.18, 0.116);
  note2.rotation.z = -0.07;
  group.add(note2);

  return group;
}
