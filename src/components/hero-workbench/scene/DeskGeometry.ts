import * as THREE from 'three';
import { resolveAssetUrl } from '../../../lib/imageLoader';
import {
  DISK_MANIFEST,
  WALL_FRAME_MANIFEST,
  type DiskId,
  type DiskManifestItem,
  type WallFrameManifestItem,
} from '../data/diskManifest';

import {
  buildAquaFlask,
  buildCeramicMug,
  buildFlipTopFloppyCase,
  buildMechanicalKeyboard,
  buildMiniArcadeJoystick,
  buildStudioDeskMat,
  buildStudioNotebook,
  type AquaFlaskRig,
  type MechanicalKeyboardRig,
  type MiniJoystickRig,
} from './DeskProps';

export interface DiskRigEntry {
  meta: DiskManifestItem;
  group: THREE.Group;
  restPosition: THREE.Vector3;
  restQuaternion: THREE.Quaternion;
  hoverProgress: number;
  shellMat: THREE.MeshStandardMaterial;
}

export interface WallFrameRigEntry {
  meta: WallFrameManifestItem;
  group: THREE.Group;
  borderMat: THREE.MeshStandardMaterial;
  hoverProgress: number;
}

export interface DeskRig {
  root: THREE.Group;
  crtScreenMesh: THREE.Mesh;
  crtFocusTarget: THREE.Vector3;
  crtFocusCameraPos: THREE.Vector3;
  crtMobileCameraPos: THREE.Vector3;
  driveSlotEntryPos: THREE.Vector3;
  driveSlotMidPos: THREE.Vector3;
  driveLedMat: THREE.MeshStandardMaterial;
  lampGroup: THREE.Group;
  lampBulbMat: THREE.MeshStandardMaterial;
  lampHeadWorldPos: THREE.Vector3;
  lampTargetWorldPos: THREE.Vector3;
  figurineGroup: THREE.Group;
  figurineRestY: number;
  keyboard: MechanicalKeyboardRig;
  joystick: MiniJoystickRig;
  aquaFlask: AquaFlaskRig;
  wallBackdropMat: THREE.MeshStandardMaterial;
  diskEntries: Map<DiskId, DiskRigEntry>;
  wallFrames: WallFrameRigEntry[];
  interactiveMeshes: THREE.Object3D[];
  dispose: () => void;
}

function getBasePath(): string {
  return (
    process.env.NEXT_PUBLIC_ACTIVE_BASE_PATH ??
    process.env.NEXT_PUBLIC_BASE_PATH ??
    ''
  );
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.5,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFloppyLabelTexture(disk: DiskManifestItem): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp matte monochrome paper sticker
    ctx.fillStyle = '#F4F4F5';
    ctx.fillRect(0, 0, 256, 256);

    // Top thin accent strip (pure monochrome for work, calibrated phosphor accent for arcade)
    ctx.fillStyle = disk.group === 'arcade' ? disk.accentColor : '#18181B';
    ctx.fillRect(0, 0, 256, 30);

    // Group code in top strip
    ctx.fillStyle = disk.group === 'arcade' ? '#09090B' : '#FAFAFA';
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      disk.group === 'work' ? 'AV // PORTFOLIO' : 'AV // ARCADE',
      14,
      15,
    );

    // Hairline rule
    ctx.fillStyle = '#18181B';
    ctx.fillRect(14, 48, 228, 2);

    // Primary disk filename
    ctx.fillStyle = '#09090B';
    ctx.font = 'bold 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(disk.fileName, 14, 62);

    // Short readable title
    ctx.fillStyle = '#3F3F46';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(disk.shortLabel, 14, 96);

    // Subtle ruled lines resembling studio archival floppy labels
    ctx.fillStyle = '#D4D4D8';
    ctx.fillRect(14, 140, 228, 1);
    ctx.fillRect(14, 168, 228, 1);
    ctx.fillRect(14, 196, 228, 1);

    // Bottom technical footer
    ctx.fillStyle = '#52525B';
    ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('HD 1.44MB · 3.5" STUDIO', 14, 214);
    ctx.fillStyle = '#09090B';
    ctx.fillText('CLICK TO INSERT', 14, 232);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function createFrameFallbackTexture(frame: WallFrameManifestItem): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#E4E4E7';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#A1A1AA';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 224, 224);
    ctx.fillStyle = '#18181B';
    ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frame.title.slice(0, 20), 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function tagInteractiveTree(
  object: THREE.Object3D,
  payload: Record<string, unknown>,
  targetList: THREE.Object3D[],
): void {
  object.userData = { ...object.userData, ...payload };
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData = { ...child.userData, ...payload };
      targetList.push(child);
    }
  });
}

export function buildDeskRig(
  crtMaterial: THREE.ShaderMaterial,
  enableShadows: boolean,
): DeskRig {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Shared calibrated studio materials (strict monochrome palette)
  const deskSurfaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#111114',
      roughness: 0.86,
      metalness: 0.05,
    }),
  );
  const deskTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1D1D21',
      roughness: 0.62,
      metalness: 0.25,
    }),
  );
  const wallBackdropMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#18181C',
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  const chassisDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1C1C20',
      roughness: 0.52,
      metalness: 0.18,
    }),
  );
  const chassisMidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2A2A30',
      roughness: 0.48,
      metalness: 0.22,
    }),
  );
  const bezelInnerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0D0D10',
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const brushedAluminumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#B8B8C0',
      roughness: 0.30,
      metalness: 0.82,
    }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#232328',
      roughness: 0.34,
      metalness: 0.76,
    }),
  );
  const driveLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3F3F46',
      emissive: new THREE.Color('#E4E4E7'),
      emissiveIntensity: 0.15,
      roughness: 0.3,
    }),
  );
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFF6E8',
      emissive: new THREE.Color('#FFE2BD'),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );
  const resinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D4D4D8',
      roughness: 0.76,
      metalness: 0.04,
    }),
  );
  const resinAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#27272A',
      roughness: 0.68,
      metalness: 0.1,
    }),
  );

  const shadowTex = trackTex(createContactShadowTexture());
  const shadowDecalMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    }),
  );

  const addContactShadow = (
    x: number,
    z: number,
    sx: number,
    sz: number,
    y = 0.002,
  ) => {
    const decal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(sx, sz)), shadowDecalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(x, y, z);
    root.add(decal);
  };

  // =========================================================================
  // 1. STUDIO DESK TOP & ARCHITECTURAL BACK WALL
  // =========================================================================
  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.14, 2.7)), deskSurfaceMat);
  deskTop.position.set(0, -0.07, 0.02);
  deskTop.receiveShadow = enableShadows;
  root.add(deskTop);

  // Front machined chamfer strip
  const deskFrontEdge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 0.025, 0.03)),
    deskTrimMat,
  );
  deskFrontEdge.position.set(0, -0.015, 1.375);
  root.add(deskFrontEdge);

  // Subtle architectural back wall + skirting trim
  const backWall = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.2, 5.2)), wallBackdropMat);
  backWall.position.set(0, 2.45, -1.32);
  backWall.receiveShadow = enableShadows;
  root.add(backWall);

  const wallRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.2, 0.05, 0.04)), deskTrimMat);
  wallRail.position.set(0, 0.025, -1.30);
  root.add(wallRail);

  // =========================================================================
  // 2. CENTERPIECE 4:3 STUDIO CRT MONITOR
  // =========================================================================
  const monitorX = -0.18;
  const monitorZ = -0.22;
  const monitorGroup = new THREE.Group();
  monitorGroup.position.set(monitorX, 0, monitorZ);

  // Swivel pedestal base
  const standBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.46, 0.52, 0.05, 28)),
    chassisMidMat,
  );
  standBase.position.set(0, 0.025, 0.02);
  standBase.castShadow = enableShadows;
  standBase.receiveShadow = enableShadows;
  monitorGroup.add(standBase);

  const standNeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.44, 0.14, 0.36)),
    bezelInnerMat,
  );
  standNeck.position.set(0, 0.11, -0.02);
  standNeck.castShadow = enableShadows;
  monitorGroup.add(standNeck);

  // Main outer CRT casing
  const bodyCenterY = 0.72;
  const outerCasing = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.42, 1.12, 0.64)),
    chassisDarkMat,
  );
  outerCasing.position.set(0, bodyCenterY, -0.02);
  outerCasing.castShadow = enableShadows;
  outerCasing.receiveShadow = enableShadows;
  monitorGroup.add(outerCasing);

  // Tapered CRT rear tube housing
  const rearHousing = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.06, 0.84, 0.42)),
    chassisMidMat,
  );
  rearHousing.position.set(0, bodyCenterY + 0.02, -0.52);
  rearHousing.castShadow = enableShadows;
  monitorGroup.add(rearHousing);

  // Recessed front frame bezel surround (4 sharp bars around the 4:3 screen)
  const screenW = 1.14;
  const screenH = 0.855; // exact 4:3 (1.14 / 0.855 = 1.3333)
  const screenCenterY = bodyCenterY + 0.025;
  const screenFrontZ = 0.305;

  const bezelTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.36, 0.12, 0.06)),
    chassisMidMat,
  );
  bezelTop.position.set(0, screenCenterY + screenH / 2 + 0.055, screenFrontZ - 0.005);
  monitorGroup.add(bezelTop);

  const bezelBottom = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.36, 0.16, 0.06)),
    chassisMidMat,
  );
  bezelBottom.position.set(0, screenCenterY - screenH / 2 - 0.075, screenFrontZ - 0.005);
  monitorGroup.add(bezelBottom);

  const bezelLeft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, screenH + 0.02, 0.06)),
    chassisMidMat,
  );
  bezelLeft.position.set(-(screenW / 2 + 0.055), screenCenterY, screenFrontZ - 0.005);
  monitorGroup.add(bezelLeft);

  const bezelRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, screenH + 0.02, 0.06)),
    chassisMidMat,
  );
  bezelRight.position.set(screenW / 2 + 0.055, screenCenterY, screenFrontZ - 0.005);
  monitorGroup.add(bezelRight);

  // Recessed dark glass surround pocket
  const screenBacking = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(screenW + 0.04, screenH + 0.04)),
    bezelInnerMat,
  );
  screenBacking.position.set(0, screenCenterY, screenFrontZ - 0.006);
  monitorGroup.add(screenBacking);

  // Live 4:3 CRT glass screen plane (custom ShaderMaterial)
  const crtScreenMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(screenW, screenH)),
    crtMaterial,
  );
  crtScreenMesh.name = 'crt-screen';
  crtScreenMesh.position.set(0, screenCenterY, screenFrontZ + 0.004);
  crtScreenMesh.userData = { interactType: 'crt' };
  monitorGroup.add(crtScreenMesh);

  // Brushed aluminum nameplate & subtle power LED on lower bezel
  const badgePlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.026, 0.015)),
    brushedAluminumMat,
  );
  badgePlate.position.set(0, screenCenterY - screenH / 2 - 0.078, screenFrontZ + 0.024);
  monitorGroup.add(badgePlate);

  const powerLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E4E4E7',
      emissive: new THREE.Color('#F4F4F0'),
      emissiveIntensity: 0.9,
      roughness: 0.25,
    }),
  );
  const powerLed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.032, 0.014, 0.016)),
    powerLedMat,
  );
  powerLed.position.set(0.54, screenCenterY - screenH / 2 - 0.078, screenFrontZ + 0.024);
  monitorGroup.add(powerLed);

  root.add(monitorGroup);
  addContactShadow(monitorX, monitorZ, 1.65, 1.15);

  const crtFocusTarget = new THREE.Vector3(
    monitorX,
    screenCenterY,
    monitorZ + screenFrontZ,
  );
  const crtFocusCameraPos = new THREE.Vector3(
    monitorX,
    screenCenterY + 0.01,
    monitorZ + screenFrontZ + 1.78,
  );
  const crtMobileCameraPos = new THREE.Vector3(
    monitorX,
    screenCenterY + 0.01,
    monitorZ + screenFrontZ + 1.95,
  );

  // =========================================================================
  // 3. DUAL FLOPPY DISK DRIVE UNIT (RIGHT OF MONITOR)
  // =========================================================================
  const driveX = 0.88;
  const driveZ = 0.08;
  const driveGroup = new THREE.Group();
  driveGroup.position.set(driveX, 0, driveZ);
  driveGroup.rotation.y = -0.14;

  const driveBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.56, 0.30, 0.54)),
    chassisDarkMat,
  );
  driveBody.position.set(0, 0.15, 0);
  driveBody.castShadow = enableShadows;
  driveBody.receiveShadow = enableShadows;
  driveGroup.add(driveBody);

  const driveFaceplate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.52, 0.24, 0.03)),
    chassisMidMat,
  );
  driveFaceplate.position.set(0, 0.15, 0.265);
  driveGroup.add(driveFaceplate);

  // Recessed floppy slot mouth
  const driveSlotMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.39, 0.028, 0.03)),
    bezelInnerMat,
  );
  driveSlotMesh.position.set(0, 0.185, 0.275);
  driveGroup.add(driveSlotMesh);

  // Brushed aluminum trim rail & eject button
  const driveTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.01, 0.012)),
    brushedAluminumMat,
  );
  driveTrim.position.set(0, 0.14, 0.28);
  driveGroup.add(driveTrim);

  const ejectBtn = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.065, 0.022, 0.025)),
    brushedAluminumMat,
  );
  ejectBtn.position.set(0.16, 0.095, 0.28);
  driveGroup.add(ejectBtn);

  const driveLed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.014, 0.016)),
    driveLedMat,
  );
  driveLed.position.set(-0.17, 0.095, 0.28);
  driveGroup.add(driveLed);

  root.add(driveGroup);
  addContactShadow(driveX, driveZ, 0.72, 0.68);

  // Exact world coordinates for Bezier insertion slot entry & midpoint
  driveGroup.updateMatrixWorld(true);
  const driveSlotEntryPos = new THREE.Vector3(0, 0.185, 0.10).applyMatrix4(
    driveGroup.matrixWorld,
  );
  const driveSlotMidPos = new THREE.Vector3(0, 0.24, 0.68).applyMatrix4(
    driveGroup.matrixWorld,
  );

  // =========================================================================
  // 4. RIGHT-HAND DISK TRAY & ALL 8 PHYSICAL 3.5" FLOPPY DISKS
  // =========================================================================
  const trayGroup = new THREE.Group();
  trayGroup.position.set(1.65, 0, 0.35);
  trayGroup.rotation.y = -0.22;

  const trayFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.025, 0.68)),
    darkMetalMat,
  );
  trayFloor.position.set(0, 0.0125, 0);
  trayFloor.castShadow = enableShadows;
  trayFloor.receiveShadow = enableShadows;
  trayGroup.add(trayFloor);

  const trayLeftWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.025, 0.13, 0.68)),
    darkMetalMat,
  );
  trayLeftWall.position.set(-0.22, 0.07, 0);
  trayGroup.add(trayLeftWall);

  const trayRightWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.025, 0.13, 0.68)),
    darkMetalMat,
  );
  trayRightWall.position.set(0.22, 0.07, 0);
  trayGroup.add(trayRightWall);

  const trayBackWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.16, 0.025)),
    darkMetalMat,
  );
  trayBackWall.position.set(0, 0.085, -0.33);
  trayGroup.add(trayBackWall);

  root.add(trayGroup);
  addContactShadow(1.65, 0.35, 0.64, 0.84);

  // Shared floppy disk sub-geometries (low draw-call footprint)
  const diskShellGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.38, 0.024));
  const diskShutterGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.115, 0.028));
  const diskLabelGeo = trackGeo(new THREE.PlaneGeometry(0.285, 0.215));
  const diskEdgeStripGeo = trackGeo(new THREE.BoxGeometry(0.355, 0.018, 0.026));

  const diskEntries = new Map<DiskId, DiskRigEntry>();

  for (const disk of DISK_MANIFEST) {
    const group = new THREE.Group();
    group.position.set(
      disk.restPosition.x,
      disk.restPosition.y,
      disk.restPosition.z,
    );
    group.rotation.set(
      disk.restRotation.x,
      disk.restRotation.y,
      disk.restRotation.z,
    );

    const shellMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: disk.group === 'work' ? '#1A1A1E' : '#16161A',
        roughness: 0.44,
        metalness: 0.14,
      }),
    );

    const shellMesh = new THREE.Mesh(diskShellGeo, shellMat);
    shellMesh.castShadow = enableShadows;
    shellMesh.receiveShadow = enableShadows;
    group.add(shellMesh);

    // Sliding aluminum shutter at bottom of disk
    const shutterMesh = new THREE.Mesh(diskShutterGeo, brushedAluminumMat);
    shutterMesh.position.set(0.02, -0.132, 0);
    group.add(shutterMesh);

    // Crisp procedural typographic label on front face (+Z)
    const labelTex = trackTex(createFloppyLabelTexture(disk));
    const labelMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: labelTex,
        roughness: 0.72,
        metalness: 0.02,
      }),
    );
    const labelMesh = new THREE.Mesh(diskLabelGeo, labelMat);
    labelMesh.position.set(0, 0.068, 0.013);
    group.add(labelMesh);

    // Thin top edge color/monochrome identifier strip so upright tray disks read cleanly
    const stripMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: disk.accentColor,
        roughness: 0.5,
        metalness: 0.1,
      }),
    );
    const stripMesh = new THREE.Mesh(diskEdgeStripGeo, stripMat);
    stripMesh.position.set(0, 0.184, 0);
    group.add(stripMesh);

    tagInteractiveTree(
      group,
      {
        interactType: 'disk',
        diskId: disk.id,
        title: disk.title,
        description: disk.description,
      },
      interactiveMeshes,
    );

    root.add(group);

    diskEntries.set(disk.id, {
      meta: disk,
      group,
      restPosition: group.position.clone(),
      restQuaternion: group.quaternion.clone(),
      hoverProgress: 0,
      shellMat,
    });
  }

  // =========================================================================
  // 5. BACK WALL — 3 CLICKABLE EDITORIAL PRINT FRAMES
  // =========================================================================
  const textureLoader = new THREE.TextureLoader();
  const basePath = getBasePath();
  const wallFrames: WallFrameRigEntry[] = [];

  for (const frame of WALL_FRAME_MANIFEST) {
    const group = new THREE.Group();
    group.position.set(frame.position.x, frame.position.y, frame.position.z);

    const borderMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#121215',
        roughness: 0.45,
        metalness: 0.25,
      }),
    );
    const outerFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(frame.width + 0.08, frame.height + 0.08, 0.045)),
      borderMat,
    );
    outerFrame.castShadow = enableShadows;
    group.add(outerFrame);

    // Off-white archival gallery mat border
    const matBoardMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#EAEAE6',
        roughness: 0.88,
        metalness: 0.0,
      }),
    );
    const matBoard = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(frame.width + 0.02, frame.height + 0.02)),
      matBoardMat,
    );
    matBoard.position.set(0, 0, 0.024);
    group.add(matBoard);

    // Artwork print surface with immediate crisp fallback & async real image load
    const fallbackTex = trackTex(createFrameFallbackTexture(frame));
    const artMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: fallbackTex,
        roughness: 0.62,
        metalness: 0.02,
      }),
    );
    const artMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(frame.width - 0.06, frame.height - 0.06)),
      artMat,
    );
    artMesh.position.set(0, 0, 0.026);
    group.add(artMesh);

    const resolvedSrc = resolveAssetUrl(frame.imageSrc, basePath);
    textureLoader.load(
      resolvedSrc,
      (loadedTex) => {
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        loadedTex.anisotropy = 4;
        textures.push(loadedTex);
        artMat.map = loadedTex;
        artMat.needsUpdate = true;
      },
      undefined,
      () => {
        // Keep crisp fallback texture quietly if image fails
      },
    );

    tagInteractiveTree(
      group,
      {
        interactType: 'frame',
        frameId: frame.id,
        projectSlug: frame.projectSlug,
        title: frame.title,
        description: frame.subtitle,
      },
      interactiveMeshes,
    );

    root.add(group);
    wallFrames.push({
      meta: frame,
      group,
      borderMat,
      hoverProgress: 0,
    });
  }

  // =========================================================================
  // 6. ARCHITECTURAL DESK LAMP (RIGHT BACK CORNER — FACING FORWARD OVER DESK)
  // =========================================================================
  const lampGroup = new THREE.Group();
  lampGroup.position.set(1.94, 0, -0.62);
  // Positive Y rotation swings local -X forward (+Z) and left (-X) over the workbench
  lampGroup.rotation.y = 0.54;

  const lampBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.045, 24)),
    darkMetalMat,
  );
  lampBase.position.set(0, 0.0225, 0);
  lampBase.castShadow = enableShadows;
  lampGroup.add(lampBase);

  // Lower strut rises cleanly from base (0, 0.04, 0) to elbow (0.14, 0.78, 0)
  const lowerStrut = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.018, 0.02, 0.76, 12)),
    darkMetalMat,
  );
  lowerStrut.position.set(0.07, 0.41, 0);
  lowerStrut.rotation.z = -0.187;
  lowerStrut.castShadow = enableShadows;
  lampGroup.add(lowerStrut);

  const elbowJoint = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.036, 14, 12)),
    brushedAluminumMat,
  );
  elbowJoint.position.set(0.14, 0.78, 0);
  lampGroup.add(elbowJoint);

  // Upper cantilever arm reaches forward-left from elbow (0.14, 0.78, 0) to wrist (-0.56, 1.34, 0)
  const upperStrut = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 0.90, 12)),
    darkMetalMat,
  );
  upperStrut.position.set(-0.21, 1.06, 0);
  upperStrut.rotation.z = 0.896;
  upperStrut.castShadow = enableShadows;
  lampGroup.add(upperStrut);

  const wristJoint = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.03, 12, 10)),
    brushedAluminumMat,
  );
  wristJoint.position.set(-0.56, 1.34, 0);
  lampGroup.add(wristJoint);

  // Conical studio lamp shade with open mouth aimed downward-left-forward across the workbench
  const shadeGroup = new THREE.Group();
  shadeGroup.position.set(-0.66, 1.24, 0);
  shadeGroup.rotation.z = -0.46;

  const lampShade = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.24, 0.32, 24, 1, true)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: '#202026',
        roughness: 0.36,
        metalness: 0.72,
        side: THREE.DoubleSide,
      }),
    ),
  );
  lampShade.castShadow = enableShadows;
  shadeGroup.add(lampShade);

  const shadeCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.045, 0.06, 0.08, 16)),
    brushedAluminumMat,
  );
  shadeCap.position.set(0, 0.16, 0);
  shadeGroup.add(shadeCap);

  const lampBulb = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.064, 16, 12)),
    lampBulbMat,
  );
  lampBulb.position.set(0, -0.05, 0);
  shadeGroup.add(lampBulb);

  lampGroup.add(shadeGroup);
  tagInteractiveTree(
    lampGroup,
    {
      interactType: 'lamp',
      title: 'Studio Desk Lamp',
      description: 'Click to brighten the whole studio room or dim',
    },
    interactiveMeshes,
  );
  root.add(lampGroup);
  addContactShadow(1.94, -0.62, 0.56, 0.56);

  lampGroup.updateMatrixWorld(true);
  const lampHeadWorldPos = new THREE.Vector3(0, -0.1, 0).applyMatrix4(
    shadeGroup.matrixWorld,
  );
  const lampTargetWorldPos = new THREE.Vector3(-0.08, 0.22, 0.24);

  // =========================================================================
  // 7. MINIATURE MATTE-RESIN FIGURINE EASTER EGG (READY FOR FUTURE .GLB SWAP)
  // =========================================================================
  const figurineGroup = new THREE.Group();
  const figurineRestY = 0;
  figurineGroup.position.set(1.30, figurineRestY, -0.48);
  figurineGroup.rotation.y = -0.36;

  // Circular gallery plinth
  const plinth = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.115, 0.125, 0.028, 22)),
    resinAccentMat,
  );
  plinth.position.set(0, 0.014, 0);
  plinth.castShadow = enableShadows;
  figurineGroup.add(plinth);

  // Sculpted stylized matte-resin avatar silhouette
  const torso = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.062, 0.11, 8, 16)),
    resinMat,
  );
  torso.position.set(0, 0.12, 0);
  torso.castShadow = enableShadows;
  figurineGroup.add(torso);

  const head = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.072, 18, 16)),
    resinMat,
  );
  head.position.set(0, 0.275, 0);
  head.castShadow = enableShadows;
  figurineGroup.add(head);

  // Studio headphones band & ear cups
  const band = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.075, 0.01, 8, 20, Math.PI)),
    resinAccentMat,
  );
  band.position.set(0, 0.28, 0);
  figurineGroup.add(band);

  const leftCup = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 12)),
    resinAccentMat,
  );
  leftCup.rotation.z = Math.PI / 2;
  leftCup.position.set(-0.075, 0.275, 0);
  figurineGroup.add(leftCup);

  const rightCup = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 12)),
    resinAccentMat,
  );
  rightCup.rotation.z = Math.PI / 2;
  rightCup.position.set(0.075, 0.275, 0);
  figurineGroup.add(rightCup);

  // Tiny visor/eye line
  const visor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.068, 0.014, 0.014)),
    resinAccentMat,
  );
  visor.position.set(0, 0.278, 0.066);
  figurineGroup.add(visor);

  tagInteractiveTree(
    figurineGroup,
    {
      interactType: 'figurine',
      title: 'Anton · Matte Resin Figure',
      description: 'Desk companion · Click for BIOS greeting',
    },
    interactiveMeshes,
  );
  root.add(figurineGroup);
  addContactShadow(1.30, -0.48, 0.28, 0.28);

  // =========================================================================
  // 8. FLIP-TOP FLOPPY CASE, DESK MAT, KEYBOARD, JOYSTICK, MUG, NOTEBOOK & AQUAFLASK
  // =========================================================================
  const propMaterials = {
    chassisDarkMat,
    chassisMidMat,
    bezelInnerMat,
    brushedAluminumMat,
    darkMetalMat,
  };
  const propTrackers = {
    trackGeo,
    trackMat,
    trackTex,
    tagInteractive: (obj: THREE.Object3D, payload: Record<string, unknown>) =>
      tagInteractiveTree(obj, payload, interactiveMeshes),
    addContactShadow,
  };

  root.add(buildFlipTopFloppyCase(propMaterials, propTrackers, enableShadows));
  root.add(buildStudioDeskMat(propTrackers, enableShadows));

  const keyboard = buildMechanicalKeyboard(propMaterials, propTrackers, enableShadows);
  root.add(keyboard.group);

  const joystick = buildMiniArcadeJoystick(propMaterials, propTrackers, enableShadows);
  root.add(joystick.group);

  root.add(buildCeramicMug(propTrackers, enableShadows));
  root.add(buildStudioNotebook(propMaterials, propTrackers, enableShadows));

  const aquaFlask = buildAquaFlask(propMaterials, propTrackers, enableShadows);
  root.add(aquaFlask.group);

  return {
    root,
    crtScreenMesh,
    crtFocusTarget,
    crtFocusCameraPos,
    crtMobileCameraPos,
    driveSlotEntryPos,
    driveSlotMidPos,
    driveLedMat,
    lampGroup,
    lampBulbMat,
    lampHeadWorldPos,
    lampTargetWorldPos,
    figurineGroup,
    figurineRestY,
    keyboard,
    joystick,
    aquaFlask,
    wallBackdropMat,
    diskEntries,
    wallFrames,
    interactiveMeshes,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
