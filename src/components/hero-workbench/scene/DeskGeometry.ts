import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { resolveAssetUrl } from '../../../lib/imageLoader';
import {
  DISK_MANIFEST,
  WALL_FRAME_MANIFEST,
  type DiskId,
  type DiskManifestItem,
  type WallFrameManifestItem,
} from '../data/diskManifest';

import type {
  CollectibleId,
  InspectableCollectible,
} from './DeskCollectibles';
import {
  buildBrandStickers,
  buildJjkWallArt,
  buildPottedDaisy,
  buildShelfBooks,
  type PottedDaisyRig,
} from './DeskDecor';
import {
  buildAquaFlask,
  buildArchitectLamp,
  buildCeramicMug,
  buildCrtStickyNotes,
  buildFlipTopFloppyCase,
  buildFloatingWallShelf,
  buildMechanicalKeyboard,
  buildMiniArcadeJoystick,
  buildStudioDeskMat,
  buildStudioNotebook,
  buildStudioSpeakers,
  createWalnutDeskTexture,
  type AquaFlaskRig,
  type ArchitectLampRig,
  type MechanicalKeyboardRig,
  type MiniJoystickRig,
} from './DeskProps';
import {
  DEFAULT_COMPANION_CONFIG,
  type CmsCompanionConfig,
} from '../../../lib/companionConfig';
import {
  buildCompanionRobot,
  type CompanionRigHandle,
} from '../../companion/RobotModelFactory';
import {
  DEFAULT_WORKBENCH_CONFIG,
  resolveEffectiveDiskStatus,
  type CmsWorkbenchConfig,
} from '../../../lib/workbenchConfig';
import { buildStudioRoomArchitecture } from './DeskRoom';
import { buildMcDonaldsUsagiReplica } from './McDonaldsUsagiReplica';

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
  trayGroup: THREE.Group;
  crtScreenMesh: THREE.Mesh;
  crtMonitorCollider: THREE.Mesh;
  crtFocusTarget: THREE.Vector3;
  crtFocusCameraPos: THREE.Vector3;
  crtMobileCameraPos: THREE.Vector3;
  driveSlotEntryPos: THREE.Vector3;
  driveSlotMidPos: THREE.Vector3;
  driveLedMat: THREE.MeshStandardMaterial;
  lamp: ArchitectLampRig;
  figurineGroup: THREE.Group;
  figurineRestY: number;
  usagiGroup: THREE.Group;
  usagiRestY: number;
  companionRig: CompanionRigHandle | null;
  keyboard: MechanicalKeyboardRig;
  joystick: MiniJoystickRig;
  aquaFlask: AquaFlaskRig;
  daisy: PottedDaisyRig;
  collectibles: Map<CollectibleId, InspectableCollectible>;
  wallBackdropMat: THREE.MeshStandardMaterial;
  diskEntries: Map<DiskId, DiskRigEntry>;
  wallFrames: WallFrameRigEntry[];
  interactiveMeshes: THREE.Object3D[];
  /** Prop groups eligible for automatic camera-frustum culling in locked mobileMode */
  mobileCullableObjects: THREE.Object3D[];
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
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createFloppyLabelTexture(
  disk: DiskManifestItem,
  maxAnisotropy: number,
  lockedLabel?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Draw at 3x resolution over the exact 256×256 archival sticker layout for crisp oblique typography
    ctx.scale(3, 3);

    // Crisp matte monochrome paper sticker
    ctx.fillStyle = '#F7F7F8';
    ctx.fillRect(0, 0, 256, 256);

    // Top thin accent strip (pure monochrome for work, calibrated phosphor accent for arcade)
    ctx.fillStyle = disk.group === 'arcade' ? disk.accentColor : '#18181B';
    ctx.fillRect(0, 0, 256, 32);

    // Group code in top strip
    ctx.fillStyle = disk.group === 'arcade' ? '#09090B' : '#FAFAFA';
    ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      disk.group === 'work' ? 'AV // PORTFOLIO' : 'AV // ARCADE',
      14,
      16,
    );

    // Hairline rule
    ctx.fillStyle = '#18181B';
    ctx.fillRect(14, 48, 228, 2);

    // Primary disk filename
    ctx.fillStyle = '#09090B';
    ctx.font = 'bold 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(disk.fileName, 14, 60);

    // Short readable title
    ctx.fillStyle = '#27272A';
    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(disk.shortLabel, 14, 96);

    // Subtle ruled lines resembling studio archival floppy labels
    ctx.fillStyle = '#D4D4D8';
    ctx.fillRect(14, 140, 228, 1.5);
    ctx.fillRect(14, 168, 228, 1.5);
    ctx.fillRect(14, 196, 228, 1.5);

    // Bottom technical footer
    ctx.fillStyle = lockedLabel ? '#B45309' : '#3F3F46';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      lockedLabel ? `LOCKED · ${lockedLabel.slice(0, 14)}` : 'HD 1.44MB · 3.5" STUDIO',
      14,
      212,
    );
    ctx.fillStyle = lockedLabel ? '#92400E' : '#09090B';
    ctx.fillText(lockedLabel ? 'TEASER / WIP ONLY' : 'CLICK TO INSERT', 14, 232);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

function createFrameFallbackTexture(
  frame: WallFrameManifestItem,
  maxAnisotropy: number,
): THREE.CanvasTexture {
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
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function tagInteractiveTree(
  object: THREE.Object3D,
  payload: Record<string, unknown>,
  targetList: THREE.Object3D[],
  colliderMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): void {
  object.userData = { ...object.userData, ...payload };

  // L-shaped spring-arm lamp keeps direct mesh raycasting (excluding non-raycastable light cone)
  // so empty space under the arm never blocks clicks on nearby disks or CRT.
  if (payload.interactType === 'lamp') {
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && mesh.raycast === THREE.Mesh.prototype.raycast) {
        mesh.userData = { ...mesh.userData, ...payload };
        targetList.push(mesh);
      }
    });
    return;
  }

  // Compact props (disks, wall frames, keyboard, joystick, AquaFlask, figurine) get ONE single
  // invisible 12-triangle proxy box collider (zero draw calls, orders-of-magnitude faster raycasting).
  const savedPos = object.position.clone();
  const savedQuat = object.quaternion.clone();
  const savedScale = object.scale.clone();

  object.position.set(0, 0, 0);
  object.quaternion.identity();
  object.scale.set(1, 1, 1);
  object.updateMatrixWorld(true);

  const localBox = new THREE.Box3();
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.raycast === THREE.Mesh.prototype.raycast) {
      localBox.expandByObject(mesh);
    }
  });

  object.position.copy(savedPos);
  object.quaternion.copy(savedQuat);
  object.scale.copy(savedScale);
  object.updateMatrixWorld(true);

  if (localBox.isEmpty()) return;

  const size = localBox.getSize(new THREE.Vector3());
  const center = localBox.getCenter(new THREE.Vector3());
  const colliderGeo = trackGeo(
    new THREE.BoxGeometry(
      Math.max(size.x, 0.04),
      Math.max(size.y, 0.04),
      Math.max(size.z, 0.04),
    ),
  );
  const collider = new THREE.Mesh(colliderGeo, colliderMat);
  collider.position.copy(center);
  collider.userData = { ...payload };
  object.add(collider);
  targetList.push(collider);
}

export function buildDeskRig(
  crtMaterial: THREE.ShaderMaterial,
  enableShadows: boolean,
  maxAnisotropy = 2,
  workbenchConfig: CmsWorkbenchConfig = DEFAULT_WORKBENCH_CONFIG,
  companionConfig: CmsCompanionConfig = DEFAULT_COMPANION_CONFIG,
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

  // Shared zero-draw-call raycast proxy material (Raycaster intersects visible meshes even when material.visible is false)
  const invisibleColliderMat = trackMat(
    new THREE.MeshBasicMaterial({ visible: false }),
  );

  // Shared calibrated studio materials + dark stained walnut desk surface
  const walnutTex = trackTex(createWalnutDeskTexture(maxAnisotropy));
  const deskSurfaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: walnutTex,
      color: '#D8CFC8',
      roughness: 0.78,
      metalness: 0.06,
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
    trackGeo(new RoundedBoxGeometry(6.8, 0.025, 0.03, 2, 0.005)),
    deskTrimMat,
  );
  deskFrontEdge.position.set(0, -0.015, 1.375);
  root.add(deskFrontEdge);

  // =========================================================================
  // 2. CENTERPIECE 4:3 STUDIO CRT MONITOR
  // =========================================================================
  const monitorX = -0.18;
  const monitorZ = -0.22;
  const monitorGroup = new THREE.Group();
  monitorGroup.position.set(monitorX, 0, monitorZ);

  // Swivel pedestal base
  const standBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.46, 0.52, 0.05, 36)),
    chassisMidMat,
  );
  standBase.position.set(0, 0.025, 0.02);
  standBase.castShadow = enableShadows;
  standBase.receiveShadow = enableShadows;
  monitorGroup.add(standBase);

  const standNeck = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.44, 0.14, 0.36, 2, 0.012)),
    bezelInnerMat,
  );
  standNeck.position.set(0, 0.11, -0.02);
  standNeck.castShadow = enableShadows;
  monitorGroup.add(standNeck);

  // Main outer CRT casing (chamfered studio silhouette eliminates 1px box jaggies)
  const bodyCenterY = 0.72;
  const outerCasing = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.42, 1.12, 0.64, 3, 0.026)),
    chassisDarkMat,
  );
  outerCasing.position.set(0, bodyCenterY, -0.02);
  outerCasing.castShadow = enableShadows;
  outerCasing.receiveShadow = enableShadows;
  monitorGroup.add(outerCasing);

  // Tapered CRT rear tube housing
  const rearHousing = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.06, 0.84, 0.42, 3, 0.022)),
    chassisMidMat,
  );
  rearHousing.position.set(0, bodyCenterY + 0.02, -0.52);
  rearHousing.castShadow = enableShadows;
  monitorGroup.add(rearHousing);

  // Recessed front frame bezel surround (4 chamfered studio bars around the 4:3 screen)
  const screenW = 1.14;
  const screenH = 0.855; // exact 4:3 (1.14 / 0.855 = 1.3333)
  const screenCenterY = bodyCenterY + 0.025;
  const screenFrontZ = 0.305;

  const bezelTop = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.36, 0.12, 0.06, 2, 0.009)),
    chassisMidMat,
  );
  bezelTop.position.set(0, screenCenterY + screenH / 2 + 0.055, screenFrontZ - 0.005);
  monitorGroup.add(bezelTop);

  const bezelBottom = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.36, 0.16, 0.06, 2, 0.009)),
    chassisMidMat,
  );
  bezelBottom.position.set(0, screenCenterY - screenH / 2 - 0.075, screenFrontZ - 0.005);
  monitorGroup.add(bezelBottom);

  const bezelLeft = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.11, screenH + 0.02, 0.06, 2, 0.009)),
    chassisMidMat,
  );
  bezelLeft.position.set(-(screenW / 2 + 0.055), screenCenterY, screenFrontZ - 0.005);
  monitorGroup.add(bezelLeft);

  const bezelRight = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.11, screenH + 0.02, 0.06, 2, 0.009)),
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
    trackGeo(new RoundedBoxGeometry(0.22, 0.026, 0.015, 2, 0.003)),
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

  // Invisible proxy box on the CRT monitor casing so mobile overview taps on
  // the bezel/stand reliably zoom into mobile-crt-focus without affecting desktop raycasts
  const crtMonitorCollider = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.52, 1.24, 0.72)),
    invisibleColliderMat,
  );
  crtMonitorCollider.position.set(0, bodyCenterY, 0.0);
  crtMonitorCollider.userData = { interactType: 'crt-monitor' };
  monitorGroup.add(crtMonitorCollider);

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
    trackGeo(new RoundedBoxGeometry(0.56, 0.30, 0.54, 3, 0.016)),
    chassisDarkMat,
  );
  driveBody.position.set(0, 0.15, 0);
  driveBody.castShadow = enableShadows;
  driveBody.receiveShadow = enableShadows;
  driveGroup.add(driveBody);

  const driveFaceplate = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.52, 0.24, 0.03, 2, 0.006)),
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
  // 4. RIGHT-HAND DISK TRAY (6 WORK DISKS) & ALL 13 PHYSICAL 3.5" FLOPPY DISKS
  // =========================================================================
  const trayGroup = new THREE.Group();
  trayGroup.position.set(1.65, 0, 0.34);
  trayGroup.rotation.y = -0.22;

  const trayFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.025, 0.78)),
    darkMetalMat,
  );
  trayFloor.position.set(0, 0.0125, 0);
  trayFloor.castShadow = enableShadows;
  trayFloor.receiveShadow = enableShadows;
  trayGroup.add(trayFloor);

  const trayLeftWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.025, 0.13, 0.78)),
    darkMetalMat,
  );
  trayLeftWall.position.set(-0.22, 0.07, 0);
  trayGroup.add(trayLeftWall);

  const trayRightWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.025, 0.13, 0.78)),
    darkMetalMat,
  );
  trayRightWall.position.set(0.22, 0.07, 0);
  trayGroup.add(trayRightWall);

  const trayBackWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.16, 0.025)),
    darkMetalMat,
  );
  trayBackWall.position.set(0, 0.085, -0.38);
  trayGroup.add(trayBackWall);

  // Parent tray contact shadow inside trayGroup so Arcade-Only Mode hides both cleanly
  const trayShadowDecal = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.66, 0.94)),
    shadowDecalMat,
  );
  trayShadowDecal.rotation.x = -Math.PI / 2;
  trayShadowDecal.position.set(0, 0.002, 0);
  trayGroup.add(trayShadowDecal);

  trayGroup.visible = workbenchConfig.workDisksEnabled;
  root.add(trayGroup);

  // Shared chamfered floppy disk sub-geometries (low draw-call footprint)
  const diskShellGeo = trackGeo(new RoundedBoxGeometry(0.36, 0.38, 0.024, 2, 0.004));
  const diskShutterGeo = trackGeo(new RoundedBoxGeometry(0.17, 0.115, 0.028, 2, 0.003));
  const diskLabelGeo = trackGeo(new THREE.PlaneGeometry(0.285, 0.215));
  const diskEdgeStripGeo = trackGeo(new RoundedBoxGeometry(0.355, 0.018, 0.026, 2, 0.003));

  const diskEntries = new Map<DiskId, DiskRigEntry>();

  for (const disk of DISK_MANIFEST) {
    const eff = resolveEffectiveDiskStatus(disk.id, disk.group, workbenchConfig);
    const isHidden = eff.status === 'hidden';
    const isLocked = eff.status === 'locked';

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
    group.visible = !isHidden;

    const shellMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isLocked
          ? '#322E2A'
          : disk.group === 'work'
            ? '#1A1A1E'
            : '#16161A',
        roughness: isLocked ? 0.68 : 0.44,
        metalness: isLocked ? 0.06 : 0.14,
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
    const labelTex = trackTex(
      createFloppyLabelTexture(
        disk,
        maxAnisotropy,
        isLocked ? eff.statusLabel : undefined,
      ),
    );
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
        color: isLocked ? '#F59E0B' : disk.accentColor,
        roughness: 0.5,
        metalness: 0.1,
      }),
    );
    const stripMesh = new THREE.Mesh(diskEdgeStripGeo, stripMat);
    stripMesh.position.set(0, 0.184, 0);
    group.add(stripMesh);

    if (!isHidden) {
      tagInteractiveTree(
        group,
        {
          interactType: 'disk',
          diskId: disk.id,
          title: isLocked ? `${disk.title} [LOCKED]` : disk.title,
          description: isLocked
            ? `${eff.statusLabel || 'Maintenance / WIP teaser'}`
            : disk.description,
        },
        interactiveMeshes,
        invisibleColliderMat,
        trackGeo,
      );
    }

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
      trackGeo(
        new RoundedBoxGeometry(
          frame.width + 0.08,
          frame.height + 0.08,
          0.045,
          2,
          0.007,
        ),
      ),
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
    const fallbackTex = trackTex(
      createFrameFallbackTexture(frame, maxAnisotropy),
    );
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
        loadedTex.anisotropy = maxAnisotropy;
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
      invisibleColliderMat,
      trackGeo,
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
  // 6. ARTICULATED ARCHITECT SPRING-ARM LAMP (WITH VOLUMETRIC BEAM & DUST MOTES)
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
      tagInteractiveTree(
        obj,
        payload,
        interactiveMeshes,
        invisibleColliderMat,
        trackGeo,
      ),
    addContactShadow,
  };

  // Enclosed matte-charcoal studio room, wood plank floor & steel desk legs
  root.add(
    buildStudioRoomArchitecture(
      propMaterials,
      wallBackdropMat,
      propTrackers,
      enableShadows,
      maxAnisotropy,
    ),
  );

  const lamp = buildArchitectLamp(propMaterials, propTrackers, enableShadows);
  root.add(lamp.group);
  root.add(lamp.dustPoints);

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
    invisibleColliderMat,
    trackGeo,
  );
  root.add(figurineGroup);
  addContactShadow(1.30, -0.48, 0.28, 0.28);

  // =========================================================================
  // 8. FLIP-TOP CASE, DESK MAT, INPUTS, SPEAKERS, SHELF BOOKS, DAISY, JJK WALL & STICKERS
  // =========================================================================
  const flipTopCase = buildFlipTopFloppyCase(
    propMaterials,
    propTrackers,
    enableShadows,
  );
  root.add(flipTopCase);

  const deskMat = buildStudioDeskMat(propTrackers, enableShadows);
  root.add(deskMat);

  const wallShelf = buildFloatingWallShelf(
    propMaterials,
    propTrackers,
    enableShadows,
  );
  root.add(wallShelf);

  const studioSpeakers = buildStudioSpeakers(
    propMaterials,
    propTrackers,
    enableShadows,
  );
  root.add(studioSpeakers);

  root.add(buildCrtStickyNotes(propTrackers, maxAnisotropy));

  const daisy = buildPottedDaisy(propTrackers, enableShadows);
  root.add(daisy.group);

  const shelfBooks = buildShelfBooks(
    propMaterials,
    propTrackers,
    enableShadows,
    basePath,
    maxAnisotropy,
  );
  root.add(shelfBooks);

  const jjkWallArt = buildJjkWallArt(
    propTrackers,
    enableShadows,
    basePath,
    maxAnisotropy,
  );
  root.add(jjkWallArt);

  const brandStickers = buildBrandStickers(
    propTrackers,
    basePath,
    maxAnisotropy,
  );
  root.add(brandStickers);

  const keyboard = buildMechanicalKeyboard(
    propMaterials,
    propTrackers,
    enableShadows,
  );
  root.add(keyboard.group);

  const joystick = buildMiniArcadeJoystick(
    propMaterials,
    propTrackers,
    enableShadows,
  );
  root.add(joystick.group);

  const ceramicMug = buildCeramicMug(propTrackers, enableShadows);
  root.add(ceramicMug);

  const studioNotebook = buildStudioNotebook(
    propMaterials,
    propTrackers,
    enableShadows,
  );
  root.add(studioNotebook);

  const aquaFlask = buildAquaFlask(
    propMaterials,
    propTrackers,
    enableShadows,
    maxAnisotropy,
  );
  root.add(aquaFlask.group);

  // Clickable McDonald's Crew Usagi seated on its Happy Meal box on the floating shelf
  const usagiRestY = 0.942;
  const usagiCollectible = buildMcDonaldsUsagiReplica(
    propTrackers,
    enableShadows,
    basePath,
    new THREE.Vector3(-1.28, usagiRestY, -1.07),
  );
  tagInteractiveTree(
    usagiCollectible.group,
    {
      interactType: 'usagi',
      title: "Usagi · McDonald's Crew",
      description: 'Chiikawa Happy Meal Edition · Tap for a studio cheer',
    },
    interactiveMeshes,
    invisibleColliderMat,
    trackGeo,
  );
  root.add(usagiCollectible.group);

  // Synced 3D AI Companion (WALL-E Scout / EVE Pod / CRT Buddy / Servo Drone / Custom .GLB)
  let companionRig: CompanionRigHandle | null = null;
  if (companionConfig.enabled && companionConfig.showOnWorkbench) {
    companionRig = buildCompanionRobot(
      companionConfig.modelId,
      companionConfig.colors,
      {
        enableShadows,
        customGlbUrl: companionConfig.customGlbUrl,
      },
    );
    const companionMount = new THREE.Group();
    companionMount.position.set(-1.04, 0, 0.28);
    companionMount.rotation.y = 0.28;

    const pad = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.20, 0.215, 0.018, 26)),
      darkMetalMat,
    );
    pad.position.y = 0.009;
    pad.receiveShadow = enableShadows;
    companionMount.add(pad);

    companionRig.group.position.set(0, 0.018, 0);
    companionRig.group.scale.setScalar(0.92);
    companionMount.add(companionRig.group);

    tagInteractiveTree(
      companionMount,
      {
        interactType: 'companion',
        title: `${companionConfig.botName} · AI Guide`,
        description: 'Click to chat · Smart FAQ & live portfolio Q&A',
      },
      interactiveMeshes,
      invisibleColliderMat,
      trackGeo,
    );
    root.add(companionMount);
    addContactShadow(-1.04, 0.28, 0.46, 0.46);
  }

  // Prop groups eligible for exact mobile camera-frustum culling (never hides CRT or visible props)
  const mobileCullableObjects: THREE.Object3D[] = [
    driveGroup,
    trayGroup,
    figurineGroup,
    flipTopCase,
    deskMat,
    wallShelf,
    studioSpeakers,
    daisy.group,
    shelfBooks,
    jjkWallArt,
    brandStickers,
    keyboard.group,
    joystick.group,
    ceramicMug,
    studioNotebook,
    aquaFlask.group,
    usagiCollectible.group,
    lamp.group,
    lamp.dustPoints,
    ...wallFrames.map((f) => f.group),
    ...Array.from(diskEntries.values()).map((d) => d.group),
  ];

  const collectibles = new Map<CollectibleId, InspectableCollectible>();

  return {
    root,
    trayGroup,
    crtScreenMesh,
    crtMonitorCollider,
    crtFocusTarget,
    crtFocusCameraPos,
    crtMobileCameraPos,
    driveSlotEntryPos,
    driveSlotMidPos,
    driveLedMat,
    lamp,
    figurineGroup,
    figurineRestY,
    usagiGroup: usagiCollectible.group,
    usagiRestY,
    companionRig,
    keyboard,
    joystick,
    aquaFlask,
    daisy,
    collectibles,
    wallBackdropMat,
    diskEntries,
    wallFrames,
    interactiveMeshes,
    mobileCullableObjects,
    dispose() {
      companionRig?.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
