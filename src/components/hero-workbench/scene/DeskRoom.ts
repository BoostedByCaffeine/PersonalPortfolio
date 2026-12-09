import * as THREE from 'three';
import type { DeskPropMaterials } from './DeskProps';
import type { DecorTrackers } from './DeskDecor';

export const STUDIO_FLOOR_Y = -1.62;

/**
 * Generates a realistic warm dark-oak wood plank floor texture with staggered seams
 * and natural tonal plank variation for the enclosed studio room.
 */
function createWoodFloorTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2B221B';
    ctx.fillRect(0, 0, 512, 512);

    const plankRows = 8;
    const plankH = 512 / plankRows;

    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed >>> 16) / 65536;
    };

    for (let r = 0; r < plankRows; r++) {
      const y = r * plankH;
      const offset = (r % 2 === 0 ? 0 : 196) + Math.floor(rand() * 90);
      const splits = [0, offset % 512, 512].sort((a, b) => a - b);

      for (let s = 0; s < splits.length - 1; s++) {
        const x0 = splits[s];
        const w = splits[s + 1] - x0;
        if (w <= 0) continue;

        const shade = Math.floor((rand() - 0.5) * 18);
        const cr = 54 + shade;
        const cg = 42 + Math.floor(shade * 0.85);
        const cb = 33 + Math.floor(shade * 0.7);
        ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
        ctx.fillRect(x0, y, w, plankH);

        // Fine wood grain streaks along each plank
        for (let g = 0; g < 16; g++) {
          const gy = y + rand() * plankH;
          ctx.fillStyle =
            g % 2 === 0
              ? 'rgba(20, 14, 10, 0.22)'
              : 'rgba(130, 104, 80, 0.08)';
          ctx.fillRect(x0, gy, w, 1 + rand() * 1.4);
        }

        // Subtle plank end-joint seam
        if (x0 > 0) {
          ctx.fillStyle = 'rgba(12, 10, 8, 0.62)';
          ctx.fillRect(x0, y, 2, plankH);
        }
      }

      // Horizontal plank bevel groove
      ctx.fillStyle = 'rgba(12, 10, 8, 0.68)';
      ctx.fillRect(0, y, 512, 2);
      ctx.fillStyle = 'rgba(255, 235, 215, 0.04)';
      ctx.fillRect(0, y + 2, 512, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Encloses the workbench inside a realistic matte-charcoal architectural studio room
 * with a warm dark-wood plank floor, side walls, baseboards, ceiling, wall power outlet,
 * and sturdy matte-black powder-coated steel desk legs grounded solidly on the floor.
 */
export function buildStudioRoomArchitecture(
  mats: DeskPropMaterials,
  wallBackdropMat: THREE.MeshStandardMaterial,
  trackers: DecorTrackers,
  enableShadows: boolean,
  maxAnisotropy = 8,
): THREE.Group {
  const group = new THREE.Group();

  const roomWidth = 10.8;
  const roomDepth = 9.4;
  const backWallZ = -1.32;
  const ceilingY = 4.35;
  const wallHeight = ceilingY - STUDIO_FLOOR_Y;
  const wallCenterY = (ceilingY + STUDIO_FLOOR_Y) / 2;
  const roomCenterZ = backWallZ + roomDepth / 2;

  const baseboardMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#17171B',
      roughness: 0.65,
      metalness: 0.12,
    }),
  );

  const ceilingMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#202228',
      roughness: 0.96,
      metalness: 0.02,
    }),
  );

  const steelLegMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#18181D',
      roughness: 0.42,
      metalness: 0.68,
    }),
  );

  const rubberFootMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#101013',
      roughness: 0.9,
      metalness: 0.05,
    }),
  );

  const woodFloorTex = trackers.trackTex(createWoodFloorTexture(maxAnisotropy));
  const woodFloorMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      map: woodFloorTex,
      roughness: 0.74,
      metalness: 0.04,
    }),
  );

  // =========================================================================
  // 1. ARCHITECTURAL ROOM SHELL (BACK WALL, SIDE WALLS, FLOOR, CEILING)
  // =========================================================================

  // Full floor-to-ceiling back wall (shares wallBackdropMat so 3-step dimmer warms/dims cleanly)
  const backWall = new THREE.Mesh(
    trackers.trackGeo(new THREE.PlaneGeometry(roomWidth, wallHeight)),
    wallBackdropMat,
  );
  backWall.position.set(0, wallCenterY, backWallZ);
  backWall.receiveShadow = enableShadows;
  group.add(backWall);

  // Left enclosing studio wall
  const leftWall = new THREE.Mesh(
    trackers.trackGeo(new THREE.PlaneGeometry(roomDepth, wallHeight)),
    wallBackdropMat,
  );
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-roomWidth / 2, wallCenterY, roomCenterZ);
  leftWall.receiveShadow = enableShadows;
  group.add(leftWall);

  // Right enclosing studio wall
  const rightWall = new THREE.Mesh(
    trackers.trackGeo(new THREE.PlaneGeometry(roomDepth, wallHeight)),
    wallBackdropMat,
  );
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(roomWidth / 2, wallCenterY, roomCenterZ);
  rightWall.receiveShadow = enableShadows;
  group.add(rightWall);

  // Warm dark-oak wood plank floor plane
  const floorMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.PlaneGeometry(roomWidth, roomDepth)),
    woodFloorMat,
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, STUDIO_FLOOR_Y, roomCenterZ);
  floorMesh.receiveShadow = enableShadows;
  group.add(floorMesh);

  // Ceiling enclosure so upward orbits never hit void
  const ceilingMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.PlaneGeometry(roomWidth, roomDepth)),
    ceilingMat,
  );
  ceilingMesh.rotation.x = Math.PI / 2;
  ceilingMesh.position.set(0, ceilingY, roomCenterZ);
  group.add(ceilingMesh);

  // Floor-level architectural baseboards along all three enclosing walls
  const baseboardH = 0.16;
  const baseboardD = 0.036;
  const baseboardY = STUDIO_FLOOR_Y + baseboardH / 2;

  const backBaseboard = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(roomWidth, baseboardH, baseboardD)),
    baseboardMat,
  );
  backBaseboard.position.set(0, baseboardY, backWallZ + baseboardD / 2);
  group.add(backBaseboard);

  const sideBaseboardGeo = trackers.trackGeo(
    new THREE.BoxGeometry(baseboardD, baseboardH, roomDepth),
  );
  const leftBaseboard = new THREE.Mesh(sideBaseboardGeo, baseboardMat);
  leftBaseboard.position.set(
    -roomWidth / 2 + baseboardD / 2,
    baseboardY,
    roomCenterZ,
  );
  group.add(leftBaseboard);

  const rightBaseboard = new THREE.Mesh(sideBaseboardGeo, baseboardMat);
  rightBaseboard.position.set(
    roomWidth / 2 - baseboardD / 2,
    baseboardY,
    roomCenterZ,
  );
  group.add(rightBaseboard);

  // Subtle corner shadow-gap trim strips where back wall meets side walls
  const cornerTrimGeo = trackers.trackGeo(
    new THREE.BoxGeometry(0.05, wallHeight, 0.05),
  );
  for (const side of [-1, 1]) {
    const cornerTrim = new THREE.Mesh(cornerTrimGeo, baseboardMat);
    cornerTrim.position.set(
      side * (roomWidth / 2 - 0.025),
      wallCenterY,
      backWallZ + 0.025,
    );
    group.add(cornerTrim);
  }

  // Subtle matte wall power outlet under the right side of the desk + studio power cord
  const outletPlate = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.18, 0.24, 0.018)),
    mats.chassisMidMat,
  );
  outletPlate.position.set(1.18, -1.16, backWallZ + 0.01);
  group.add(outletPlate);

  for (const sy of [-0.048, 0.048]) {
    const socket = new THREE.Mesh(
      trackers.trackGeo(new THREE.BoxGeometry(0.085, 0.055, 0.01)),
      mats.bezelInnerMat,
    );
    socket.position.set(1.18, -1.16 + sy, backWallZ + 0.019);
    group.add(socket);
  }

  // =========================================================================
  // 2. MATTE-BLACK POWDER-COATED STEEL DESK LEGS & UNDER-DESK FRAME
  // =========================================================================
  // Tabletop bottom sits at y = -0.14; wood floor sits at STUDIO_FLOOR_Y = -1.62
  const deskBottomY = -0.14;
  const footPadH = 0.024;
  const legHeight = deskBottomY - (STUDIO_FLOOR_Y + footPadH);
  const legCenterY = STUDIO_FLOOR_Y + footPadH + legHeight / 2;

  // Under-desk perimeter steel apron rails directly beneath the walnut tabletop
  const apronH = 0.068;
  const apronY = deskBottomY - apronH / 2;
  const legX = 3.06;
  const frontLegZ = 1.06;
  const backLegZ = -1.04;
  const sideSpanZ = frontLegZ - backLegZ;
  const sideCenterZ = (frontLegZ + backLegZ) / 2;

  const frontBackApronGeo = trackers.trackGeo(
    new THREE.BoxGeometry(legX * 2 + 0.09, apronH, 0.055),
  );
  const frontApron = new THREE.Mesh(frontBackApronGeo, steelLegMat);
  frontApron.position.set(0, apronY, frontLegZ);
  frontApron.castShadow = enableShadows;
  group.add(frontApron);

  const backApron = new THREE.Mesh(frontBackApronGeo, steelLegMat);
  backApron.position.set(0, apronY, backLegZ);
  backApron.castShadow = enableShadows;
  group.add(backApron);

  const sideApronGeo = trackers.trackGeo(
    new THREE.BoxGeometry(0.055, apronH, sideSpanZ),
  );
  for (const side of [-1, 1]) {
    const sideApron = new THREE.Mesh(sideApronGeo, steelLegMat);
    sideApron.position.set(side * legX, apronY, sideCenterZ);
    sideApron.castShadow = enableShadows;
    group.add(sideApron);
  }

  // Four heavy square-tube steel desk legs + adjustable leveling pads
  const legGeo = trackers.trackGeo(new THREE.BoxGeometry(0.09, legHeight, 0.09));
  const footGeo = trackers.trackGeo(
    new THREE.CylinderGeometry(0.052, 0.058, footPadH, 16),
  );
  const collarGeo = trackers.trackGeo(
    new THREE.CylinderGeometry(0.036, 0.036, 0.016, 12),
  );

  const legPositions: Array<[number, number]> = [
    [-legX, frontLegZ],
    [legX, frontLegZ],
    [-legX, backLegZ],
    [legX, backLegZ],
  ];

  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, steelLegMat);
    leg.position.set(lx, legCenterY, lz);
    leg.castShadow = enableShadows;
    leg.receiveShadow = enableShadows;
    group.add(leg);

    const collar = new THREE.Mesh(collarGeo, mats.brushedAluminumMat);
    collar.position.set(lx, STUDIO_FLOOR_Y + footPadH + 0.004, lz);
    group.add(collar);

    const foot = new THREE.Mesh(footGeo, rubberFootMat);
    foot.position.set(lx, STUDIO_FLOOR_Y + footPadH / 2, lz);
    group.add(foot);

    // Contact shadow grounded right on the wood floor beneath each foot
    trackers.addContactShadow(lx, lz, 0.34, 0.34, STUDIO_FLOOR_Y + 0.004);
  }

  // Lower horizontal side stretcher bars connecting front & back legs (industrial studio frame)
  const stretcherGeo = trackers.trackGeo(
    new THREE.BoxGeometry(0.06, 0.06, sideSpanZ),
  );
  for (const side of [-1, 1]) {
    const stretcher = new THREE.Mesh(stretcherGeo, steelLegMat);
    stretcher.position.set(side * legX, STUDIO_FLOOR_Y + 0.24, sideCenterZ);
    stretcher.castShadow = enableShadows;
    group.add(stretcher);
  }

  // Full-width rear structural crossbar preventing lateral sway
  const rearCrossbar = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(legX * 2, 0.058, 0.052)),
    steelLegMat,
  );
  rearCrossbar.position.set(0, -0.66, backLegZ);
  rearCrossbar.castShadow = enableShadows;
  group.add(rearCrossbar);

  // Suspended under-desk steel cable tray + tidy studio power cord to wall outlet
  const cableTray = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(2.5, 0.085, 0.22)),
    mats.darkMetalMat,
  );
  cableTray.position.set(0.28, -0.26, -0.92);
  group.add(cableTray);

  const powerCordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.92, -0.28, -0.92),
    new THREE.Vector3(1.12, -0.64, -1.16),
    new THREE.Vector3(1.18, -1.11, backWallZ + 0.04),
  ]);
  const powerCord = new THREE.Mesh(
    trackers.trackGeo(new THREE.TubeGeometry(powerCordCurve, 14, 0.011, 6, false)),
    rubberFootMat,
  );
  group.add(powerCord);

  // Broad soft floor shadow cast directly underneath the studio desk slab
  trackers.addContactShadow(0, 0.04, 6.9, 2.9, STUDIO_FLOOR_Y + 0.003);

  return group;
}
