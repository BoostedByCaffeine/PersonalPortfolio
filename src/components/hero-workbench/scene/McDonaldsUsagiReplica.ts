import * as THREE from 'three';
import { resolveAssetUrl } from '../../../lib/imageLoader';
import type {
  CollectibleTrackers,
  InspectableCollectible,
} from './DeskCollectibles';

/**
 * Draws the iconic golden McDonald's arches onto a 2D canvas context.
 */
function drawGoldenArches(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  lineWidth: number,
): void {
  ctx.save();
  ctx.strokeStyle = '#FFC72C';
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left arch
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.46, cy + h * 0.46);
  ctx.bezierCurveTo(
    cx - w * 0.44,
    cy - h * 0.54,
    cx - w * 0.04,
    cy - h * 0.54,
    cx,
    cy + h * 0.24,
  );
  ctx.stroke();

  // Right arch
  ctx.beginPath();
  ctx.moveTo(cx, cy + h * 0.24);
  ctx.bezierCurveTo(
    cx + w * 0.04,
    cy - h * 0.54,
    cx + w * 0.44,
    cy - h * 0.54,
    cx + w * 0.46,
    cy + h * 0.46,
  );
  ctx.stroke();
  ctx.restore();
}

/**
 * Top face of the McDonald's Happy Meal Chiikawa packaging box:
 * bright red lid with sweeping golden Happy Meal smile arc and circular dark-red center disc.
 */
function createBoxTopTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(0.5, 0.5);
    ctx.fillStyle = '#E31922';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle darker crimson circular seat shadow disc matching reference photo
    ctx.fillStyle = '#C4131B';
    ctx.beginPath();
    ctx.arc(256, 256, 152, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping golden-yellow Happy Meal smile arc
    ctx.strokeStyle = '#FFC72C';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(256, 178, 178, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();

    // Smile corner dimple ticks
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(106, 286);
    ctx.lineTo(138, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(406, 286);
    ctx.lineTo(374, 256);
    ctx.stroke();

    // Subtle box lid fold hairline near edges
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 504);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Front face of the Chiikawa × McDonald's box:
 * crisp red left column with golden arches, black top-right CHiiKAWA header,
 * and photo-mapped Momonga & Usagi McDonald's counter artwork.
 */
function createBoxFrontTexture(basePath: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const drawFrameOverlay = (c: CanvasRenderingContext2D) => {
    // Left 32% McDonald's red band + golden M
    c.fillStyle = '#E31922';
    c.fillRect(0, 0, 166, 512);
    drawGoldenArches(c, 83, 108, 108, 108, 18);

    // Top-right charcoal header bar with playful CHiiKAWA wordmark
    c.fillStyle = '#18181B';
    c.fillRect(166, 0, 346, 138);

    c.fillStyle = '#FAFAFA';
    c.font = 'bold 48px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('CHiiKAWA', 340, 72);
  };

  if (ctx) {
    ctx.save();
    ctx.scale(0.5, 0.5);
    // Immediate high-contrast illustrated fallback before photo loads
    ctx.fillStyle = '#8FA2B2';
    ctx.fillRect(166, 138, 346, 374);
    ctx.fillStyle = '#D9C5B0';
    ctx.fillRect(166, 382, 346, 130);
    // Counter wall tiles
    ctx.fillStyle = '#E4E4E7';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(184 + i * 82, 168, 66, 42);
    }
    // Stylized Momonga & Usagi silhouette fallback
    ctx.fillStyle = '#D6D3D1';
    ctx.beginPath();
    ctx.arc(210, 384, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F5E09B';
    ctx.beginPath();
    ctx.arc(426, 396, 52, 0, Math.PI * 2);
    ctx.fill();
    drawFrameOverlay(ctx);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  tex.needsUpdate = true;

  // Upgrade seamlessly with the real photo-mapped Chiikawa front illustration
  if (typeof window !== 'undefined') {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.src = resolveAssetUrl('/assets/aistudio/image_be3caa49.webp', basePath);
    img.onload = () => {
      const c = canvas.getContext('2d');
      if (!c) return;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      // Crop the exact square front box face from image_be3caa49.png cleanly
      c.drawImage(
        img,
        img.width * 0.228,
        img.height * 0.576,
        img.width * 0.515,
        img.height * 0.262,
        0,
        0,
        256,
        256,
      );
      // Reinforce crisp straight border edges so zero table background peeks in
      c.strokeStyle = '#18181B';
      c.lineWidth = 2;
      c.strokeRect(1, 1, 254, 254);
      c.restore();
      tex.needsUpdate = true;
    };
  }

  return tex;
}

/**
 * Side face of the box matching the yellow "Usagi McDonald's Crew" line-art panel.
 */
function createBoxSideTexture(basePath: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.save();
    ctx.scale(0.5, 0.5);
    // Crisp yellow border + white diagram card fallback matching image_5c380432.png
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#FAFAFA';
    ctx.fillRect(36, 36, 440, 412);
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, 440, 412);
    ctx.beginPath();
    ctx.moveTo(212, 36);
    ctx.lineTo(212, 448);
    ctx.stroke();

    ctx.fillStyle = '#18181B';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Usagi', 344, 100);
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText("McDonald's Crew", 344, 134);

    // Simple line-art Usagi icon fallback
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(344, 290, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  tex.needsUpdate = true;

  if (typeof window !== 'undefined') {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.src = resolveAssetUrl('/assets/aistudio/image_5c380432.png', basePath);
    img.onload = () => {
      const c = canvas.getContext('2d');
      if (!c) return;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      // Crop the yellow "Usagi McDonald's Crew" box face cleanly from image_5c380432.png
      c.drawImage(
        img,
        img.width * 0.055,
        img.height * 0.545,
        img.width * 0.875,
        img.height * 0.405,
        0,
        0,
        256,
        256,
      );
      c.restore();
      tex.needsUpdate = true;
    };
  }

  return tex;
}

/**
 * Back face of the McDonald's red Happy Meal box.
 */
function createBoxBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(0.5, 0.5);
    ctx.fillStyle = '#E31922';
    ctx.fillRect(0, 0, 512, 512);
    drawGoldenArches(ctx, 256, 210, 178, 168, 28);
    ctx.fillStyle = '#FAFAFA';
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHiiKAWA', 256, 368);
    ctx.fillStyle = '#FDE047';
    ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('HAPPY MEAL EDITION', 256, 412);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Seamless equirectangular head texture for Usagi (1024×512) matching image_e0acbe32.png:
 * butter-cream vinyl base, delicate arched brown brows, glossy dark-brown eyes with
 * upper white highlight + warm lower crescent, playful ':3' curled-tongue smirk,
 * and wide rose-pink oval cheek blushes with 4 crisp angled dark-brown hash marks.
 */
function createUsagiHeadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.scale(0.5, 0.5);
    // Warm butter-cream base across entire sphere (zero seam!)
    ctx.fillStyle = '#F5E09B';
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle soft warm shading toward lower chin
    const chinGrad = ctx.createLinearGradient(0, 290, 0, 512);
    chinGrad.addColorStop(0, 'rgba(225, 175, 95, 0)');
    chinGrad.addColorStop(1, 'rgba(210, 156, 82, 0.22)');
    ctx.fillStyle = chinGrad;
    ctx.fillRect(0, 290, 1024, 222);

    const cx = 512;
    const eyeY = 266;
    const eyeDx = 45;

    // Arched thin dark-brown eyebrows
    ctx.strokeStyle = '#4B2B1E';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx - 56, eyeY - 12, 54, Math.PI * 1.24, Math.PI * 1.66);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx + 56, eyeY - 12, 54, Math.PI * 1.34, Math.PI * 1.76);
    ctx.stroke();

    // Glossy dark-brown round eyes with white upper highlight & warm lower inner arc
    for (const side of [-1, 1]) {
      const ex = cx + side * eyeDx;
      ctx.fillStyle = '#3B1E14';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 17.5, 21.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Upper-left bright white specular catchlight
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex - 2.5, eyeY - 6.5, 8.8, 7.6, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Subtle warm amber-cream lower crescent inside eye (signature Chiikawa anime eye)
      ctx.strokeStyle = '#E8D5C4';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 3, 9.5, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
    }

    // Playful ':3' mouth with tiny curved smile chin line underneath
    ctx.strokeStyle = '#3B1E14';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 21, eyeY + 26);
    ctx.quadraticCurveTo(cx - 10, eyeY + 41, cx, eyeY + 28);
    ctx.quadraticCurveTo(cx + 10, eyeY + 41, cx + 21, eyeY + 26);
    ctx.stroke();

    // Cute tiny curled smirk chin stroke beneath the center of the ':3'
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.arc(cx + 2, eyeY + 42, 9.5, Math.PI * 0.55, Math.PI * 1.38);
    ctx.stroke();

    // Wide rose-pink oval cheek blushes + 4 diagonal dark-brown hash strokes each
    for (const side of [-1, 1]) {
      const bx = cx + side * 88;
      const by = eyeY + 32;

      ctx.fillStyle = '#F298A8';
      ctx.beginPath();
      ctx.ellipse(bx, by, 30, 17, side * -0.06, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#4B2B1E';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const hx = bx - 15 + i * 10;
        ctx.beginPath();
        ctx.moveTo(hx - 2.5, by + 6.5);
        ctx.lineTo(hx + 3.5, by - 6.5);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Wrap-around McDonald's Crew uniform shirt texture:
 * crisp cool-grey collared button-up shirt, black center tie, and tiny golden M pin.
 */
function createCrewUniformTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(0.5, 0.5);
    // Light grey McDonald's crew shirt
    ctx.fillStyle = '#D8DAE0';
    ctx.fillRect(0, 0, 512, 128);

    // Lower dark waist trim where shirt meets black trousers
    ctx.fillStyle = '#18181B';
    ctx.fillRect(0, 108, 512, 20);

    const cx = 256;
    // Crisp folded collar triangles
    ctx.strokeStyle = '#9EA2AC';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 56, 8);
    ctx.lineTo(cx - 24, 48);
    ctx.lineTo(cx, 24);
    ctx.lineTo(cx + 24, 48);
    ctx.lineTo(cx + 56, 8);
    ctx.stroke();

    // Vertical jet-black crew tie straight down center
    ctx.fillStyle = '#141417';
    ctx.beginPath();
    ctx.moveTo(cx - 9, 18);
    ctx.lineTo(cx + 9, 18);
    ctx.lineTo(cx + 12, 112);
    ctx.lineTo(cx - 12, 112);
    ctx.closePath();
    ctx.fill();

    // Tiny golden McDonald's M emblem on wearer's right chest (viewer's left)
    drawGoldenArches(ctx, cx - 54, 72, 26, 22, 4.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Golden M badge texture for the front of Usagi's glossy black McDonald's crew visor cap.
 */
function createCapLogoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(0.5, 0.5);
    ctx.clearRect(0, 0, 128, 128);
    drawGoldenArches(ctx, 64, 66, 72, 68, 12);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds an exact, lightweight, clickable 3D replica of McDonald's Crew Usagi
 * sitting flush atop its red-and-yellow Chiikawa Happy Meal packaging box.
 */
export function buildMcDonaldsUsagiReplica(
  trackers: CollectibleTrackers,
  enableShadows: boolean,
  basePath: string,
  worldPosition: THREE.Vector3,
): InspectableCollectible {
  const group = new THREE.Group();
  group.position.copy(worldPosition);
  // Gently angled toward the desk center so both front CHiiKAWA art & yellow side panel catch the eye
  group.rotation.y = 0.20;

  // =========================================================================
  // 1. MCDONALD'S × CHIIKAWA HAPPY MEAL PACKAGING BOX
  // =========================================================================
  const boxW = 0.21;
  const boxH = 0.19;
  const boxD = 0.21;

  const frontTex = trackers.trackTex(createBoxFrontTexture(basePath));
  const sideTex = trackers.trackTex(createBoxSideTexture(basePath));
  const topTex = trackers.trackTex(createBoxTopTexture());
  const backTex = trackers.trackTex(createBoxBackTexture());

  const makeBoxMat = (map: THREE.CanvasTexture) =>
    trackers.trackMat(
      new THREE.MeshStandardMaterial({
        map,
        roughness: 0.44,
        metalness: 0.02,
      }),
    );

  const bottomMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D41720',
      roughness: 0.65,
      metalness: 0.0,
    }),
  );

  const sideMat = makeBoxMat(sideTex);
  const boxMaterials = [
    sideMat, // +X right
    sideMat, // -X left
    makeBoxMat(topTex), // +Y top red Happy Meal smile
    bottomMat, // -Y bottom
    makeBoxMat(frontTex), // +Z front CHiiKAWA & Momonga/Usagi
    makeBoxMat(backTex), // -Z back
  ];

  const boxMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(boxW, boxH, boxD)),
    boxMaterials,
  );
  boxMesh.position.set(0, boxH / 2, 0);
  boxMesh.castShadow = enableShadows;
  boxMesh.receiveShadow = enableShadows;
  group.add(boxMesh);

  // Subtle folded cardboard top-lid lip edge for crisp box realism
  const lidLipMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E31922',
      roughness: 0.46,
      metalness: 0.02,
    }),
  );
  const lidLip = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(boxW + 0.004, 0.006, boxD + 0.004)),
    lidLipMat,
  );
  lidLip.position.set(0, boxH - 0.002, 0);
  group.add(lidLip);

  // =========================================================================
  // 2. USAGI (MCDONALD'S CREW) GLOSSY VINYL FIGURINE SEATED ON BOX TOP
  // =========================================================================
  const usagi = new THREE.Group();
  usagi.position.set(0, boxH, 0.006);
  group.add(usagi);

  const vinylCreamMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F5E09B',
      roughness: 0.24,
      metalness: 0.04,
    }),
  );
  const earPinkMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F2A6B6',
      roughness: 0.28,
      metalness: 0.03,
    }),
  );
  const vinylBlackMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#161619',
      roughness: 0.22,
      metalness: 0.08,
    }),
  );
  const sleeveGreyMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D8DAE0',
      roughness: 0.28,
      metalness: 0.03,
    }),
  );

  // --- Seated Black Trousers & Cute Shiny Black Feet ---
  const pantsMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.056, 0.052, 0.028, 20)),
    vinylBlackMat,
  );
  pantsMesh.position.set(0, 0.015, 0);
  usagi.add(pantsMesh);

  const footGeo = trackers.trackGeo(new THREE.CapsuleGeometry(0.0115, 0.016, 4, 10));
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(footGeo, vinylBlackMat);
    foot.rotation.x = Math.PI / 2 - 0.12;
    foot.rotation.z = side * -0.14;
    foot.position.set(side * 0.027, 0.011, 0.044);
    usagi.add(foot);
  }

  // --- Light-Grey Collared McDonald's Crew Uniform Shirt ---
  const uniformTex = trackers.trackTex(createCrewUniformTexture());
  const uniformMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      map: uniformTex,
      roughness: 0.28,
      metalness: 0.03,
    }),
  );
  const torsoMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.059, 0.057, 0.036, 20)),
    uniformMat,
  );
  // Rotate so UV center u=0.5 (tie & collar) faces +Z cleanly
  torsoMesh.rotation.y = Math.PI;
  torsoMesh.position.set(0, 0.046, 0);
  usagi.add(torsoMesh);

  // Stubby short grey sleeves & butter-cream little hands angled slightly down-outward
  const sleeveGeo = trackers.trackGeo(new THREE.CapsuleGeometry(0.011, 0.012, 4, 8));
  const handGeo = trackers.trackGeo(new THREE.SphereGeometry(0.0105, 8, 8));
  for (const side of [-1, 1]) {
    const sleeve = new THREE.Mesh(sleeveGeo, sleeveGreyMat);
    sleeve.position.set(side * 0.062, 0.046, 0.008);
    sleeve.rotation.z = side * 0.72;
    usagi.add(sleeve);

    const hand = new THREE.Mesh(handGeo, vinylCreamMat);
    hand.position.set(side * 0.073, 0.039, 0.012);
    usagi.add(hand);
  }

  // --- Plump Butter-Cream Glossy Vinyl Head with Seamless Equirectangular Face ---
  const headTex = trackers.trackTex(createUsagiHeadTexture());
  const headMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      map: headTex,
      roughness: 0.22,
      metalness: 0.04,
    }),
  );
  const headMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.SphereGeometry(0.079, 24, 18)),
    headMat,
  );
  headMesh.scale.set(1.07, 0.94, 0.96);
  // Rotating -PI/2 around Y maps u=0.5 (+X meridian) directly onto +Z front!
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.position.set(0, 0.125, 0);
  headMesh.castShadow = enableShadows;
  usagi.add(headMesh);

  // --- Glossy Black McDonald's Crew Cap Perched Around Ear Base ---
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.194, 0.004);
  capGroup.rotation.x = -0.06;
  usagi.add(capGroup);

  const capCrown = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.031, 0.035, 0.028, 16)),
    vinylBlackMat,
  );
  capCrown.scale.set(1.16, 1.0, 0.96);
  capCrown.position.set(0, 0.014, 0);
  capGroup.add(capCrown);

  // Rounded cap top dome edge
  const capTopRing = new THREE.Mesh(
    trackers.trackGeo(new THREE.TorusGeometry(0.028, 0.007, 6, 14)),
    vinylBlackMat,
  );
  capTopRing.rotation.x = Math.PI / 2;
  capTopRing.scale.set(1.12, 0.94, 1);
  capTopRing.position.set(0, 0.026, 0);
  capGroup.add(capTopRing);

  // Sculpted curved glossy black front visor brim
  const capVisor = new THREE.Mesh(
    trackers.trackGeo(new THREE.SphereGeometry(0.031, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    vinylBlackMat,
  );
  capVisor.scale.set(1.14, 0.26, 0.85);
  capVisor.position.set(0, 0.003, 0.026);
  capVisor.rotation.x = 0.14;
  capGroup.add(capVisor);

  // Crisp golden McDonald's M emblem right on the front crown of the cap
  const capLogoTex = trackers.trackTex(createCapLogoTexture());
  const capLogoMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      map: capLogoTex,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.35,
      metalness: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  const capLogoMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.PlaneGeometry(0.024, 0.024)),
    capLogoMat,
  );
  capLogoMesh.position.set(0.008, 0.016, 0.0345);
  capLogoMesh.rotation.y = 0.16;
  capGroup.add(capLogoMesh);

  // --- Two Tall Close-Set Upright Bunny Ears Protruding Through the Cap ---
  const earGeo = trackers.trackGeo(new THREE.CapsuleGeometry(0.0155, 0.044, 6, 10));
  const earInnerGeo = trackers.trackGeo(new THREE.CapsuleGeometry(0.0088, 0.032, 4, 8));

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, vinylCreamMat);
    ear.position.set(side * 0.0155, 0.236, 0.0);
    ear.rotation.z = side * -0.045;
    usagi.add(ear);

    const earInner = new THREE.Mesh(earInnerGeo, earPinkMat);
    earInner.scale.set(0.95, 1.0, 0.35);
    earInner.position.set(side * 0.0165, 0.235, 0.0125);
    earInner.rotation.z = side * -0.045;
    usagi.add(earInner);
  }

  // Static decorative shelf figurine (360° close-up inspection disabled)

  const focusTarget = worldPosition.clone().add(new THREE.Vector3(0, 0.21, 0.01));
  const inspectCameraPos = worldPosition
    .clone()
    .add(new THREE.Vector3(0.16, 0.30, 0.72));

  return {
    id: 'usagi-mcdonalds',
    title: "Usagi · McDonald's Crew",
    subtitle: 'Chiikawa Happy Meal Edition · Floating Shelf',
    description:
      "Glossy vinyl Usagi wearing the McDonald's crew visor cap and collared tie uniform, seated atop its red-and-yellow Happy Meal display box.",
    group,
    focusTarget,
    inspectCameraPos,
    minDistance: 0.42,
    maxDistance: 1.35,
  };
}
