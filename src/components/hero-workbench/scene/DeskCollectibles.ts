import * as THREE from 'three';

export type CollectibleId =
  | 'jackdaw'
  | 'edward-kenway'
  | 'chiikawa-quartet'
  | 'usagi-mcdonalds';

export interface InspectableCollectible {
  id: CollectibleId;
  title: string;
  subtitle: string;
  description: string;
  group: THREE.Group;
  focusTarget: THREE.Vector3;
  inspectCameraPos: THREE.Vector3;
  minDistance: number;
  maxDistance: number;
}

export interface CollectibleTrackers {
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
  tagInteractive: (object: THREE.Object3D, payload: Record<string, unknown>) => void;
}

// ============================================================================
// PROCEDURAL TEXTURE HELPERS FOR COLLECTIBLES
// ============================================================================

function createNameplateTexture(
  line1: string,
  line2: string | null,
  bg: string,
  border: string,
  ink: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (line2) {
      ctx.font = 'bold 34px Georgia, serif';
      ctx.fillText(line1, 256, 48);
      ctx.font = 'bold 26px Georgia, serif';
      ctx.fillText(line2, 256, 86);
    } else {
      ctx.font = 'bold 46px Georgia, serif';
      ctx.fillText(line1, 256, 66);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createJollyRogerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0D0D10';
    ctx.fillRect(0, 0, 256, 160);

    // Crossed cutlasses / bones behind Assassin skull
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(74, 128);
    ctx.lineTo(182, 48);
    ctx.moveTo(182, 128);
    ctx.lineTo(74, 48);
    ctx.stroke();

    // Stylized Black Flag skull silhouette
    ctx.fillStyle = '#F4F4F0';
    ctx.beginPath();
    ctx.ellipse(128, 66, 30, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(110, 82, 36, 22);

    // Eye sockets & nose
    ctx.fillStyle = '#0D0D10';
    ctx.beginPath();
    ctx.arc(116, 66, 8, 0, Math.PI * 2);
    ctx.arc(140, 66, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(128, 74);
    ctx.lineTo(123, 84);
    ctx.lineTo(133, 84);
    ctx.closePath();
    ctx.fill();

    // Teeth slits
    ctx.fillRect(118, 92, 3, 10);
    ctx.fillRect(126, 92, 3, 10);
    ctx.fillRect(134, 92, 3, 10);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createChiikawaHeadTexture(
  character: 'hachiware' | 'usagi' | 'chiikawa' | 'kurimanju',
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Base vinyl color per character matching Photo 1
    const baseColor =
      character === 'hachiware'
        ? '#F8F8F6'
        : character === 'usagi'
          ? '#FDE4BF'
          : character === 'chiikawa'
            ? '#FAFAF8'
            : '#F3DAB8';
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);

    // Top crown/bangs pattern (mapped on UV where front face sits around u = 0.5 -> x = 256)
    if (character === 'hachiware') {
      // Iconic vivid sky-blue curved bangs parting in the center
      ctx.fillStyle = '#38A3F1';
      ctx.fillRect(0, 0, w, 92);
      // White inverted-V center forehead part right above the eyes
      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.moveTo(256, 46);
      ctx.quadraticCurveTo(234, 88, 198, 98);
      ctx.lineTo(314, 98);
      ctx.quadraticCurveTo(278, 88, 256, 46);
      ctx.closePath();
      ctx.fill();
    } else if (character === 'kurimanju') {
      // Smooth chestnut-brown cap across the top of the head
      ctx.fillStyle = '#5C3326';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, 82);
      ctx.quadraticCurveTo(256, 112, 0, 82);
      ctx.closePath();
      ctx.fill();
    }

    // Center of front face on SphereGeometry UV (rotated -PI/2 so u=0.5 faces +Z)
    const cx = 256;
    const cy = 148;

    // Rosy pink oval cheeks with cute diagonal blush hash marks
    for (const side of [-1, 1]) {
      const bx = cx + side * 56;
      const by = cy + 16;
      ctx.fillStyle = '#F7A8B0';
      ctx.beginPath();
      ctx.ellipse(bx, by, 21, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#3A2322';
      ctx.lineWidth = 2.6;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(bx + i * 7 - 2, by + 5);
        ctx.lineTo(bx + i * 7 + 2, by - 5);
        ctx.stroke();
      }
    }

    // Eyes & Eyebrows per character
    ctx.strokeStyle = '#1E1B1A';
    ctx.fillStyle = '#1E1B1A';
    ctx.lineCap = 'round';

    if (character === 'chiikawa') {
      // Joyful squinted curved ^ ^ eyes + arched eyebrows
      ctx.lineWidth = 4.5;
      for (const side of [-1, 1]) {
        const ex = cx + side * 26;
        // Brow
        ctx.beginPath();
        ctx.arc(ex, cy - 16, 13, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        // Happy squinted eye
        ctx.beginPath();
        ctx.arc(ex, cy + 4, 11, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else if (character === 'usagi') {
      // Wide arched playful eyebrows + large sparkling eyes
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.arc(cx - 28, cy - 8, 22, Math.PI * 1.15, Math.PI * 1.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 28, cy - 8, 22, Math.PI * 1.25, Math.PI * 1.85);
      ctx.stroke();

      for (const side of [-1, 1]) {
        const ex = cx + side * 24;
        ctx.beginPath();
        ctx.ellipse(ex, cy - 2, 10, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - 2, cy - 5, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1E1B1A';
      }
    } else {
      // Hachiware & Kurimanju: bright glossy round eyes with white highlights
      const eyeR = character === 'hachiware' ? 10 : 7.5;
      for (const side of [-1, 1]) {
        const ex = cx + side * 25;
        ctx.beginPath();
        ctx.ellipse(ex, cy - 2, eyeR, eyeR * 1.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - 2, cy - 5, eyeR * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1E1B1A';

        if (character === 'hachiware') {
          // Tiny straight brows
          ctx.lineWidth = 3.4;
          ctx.beginPath();
          ctx.moveTo(ex - 6, cy - 21);
          ctx.lineTo(ex + 6, cy - 21);
          ctx.stroke();
        }
      }
    }

    // Mouth per character
    ctx.lineWidth = 3.6;
    ctx.strokeStyle = '#1E1B1A';
    if (character === 'usagi') {
      // Iconic mischievous pinched "3/w" bunny grin
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 12);
      ctx.quadraticCurveTo(cx - 4, cy + 20, cx, cy + 13);
      ctx.quadraticCurveTo(cx + 4, cy + 20, cx + 10, cy + 12);
      ctx.moveTo(cx, cy + 13);
      ctx.lineTo(cx - 2, cy + 24);
      ctx.stroke();
    } else if (character === 'kurimanju') {
      // Calm gentle cat smile
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy + 13);
      ctx.quadraticCurveTo(cx - 5, cy + 21, cx, cy + 14);
      ctx.quadraticCurveTo(cx + 5, cy + 21, cx + 11, cy + 13);
      ctx.stroke();
    } else {
      // Hachiware & Chiikawa: cheerful open smiling mouth with soft pink tongue
      ctx.fillStyle = '#F28B96';
      ctx.beginPath();
      ctx.arc(cx, cy + 18, 9, 0, Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy + 13);
      ctx.quadraticCurveTo(cx - 5, cy + 20, cx, cy + 14);
      ctx.quadraticCurveTo(cx + 5, cy + 20, cx + 11, cy + 13);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + 18, 8.5, 0.1, Math.PI - 0.1);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper to create a gently billowing curved rectangular square sail geometry.
 */
function createCurvedSailGeometry(
  width: number,
  height: number,
  billow: number,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 6, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width / 2);
    const ny = y / (height / 2);
    // Smooth parabolic wind-filled curve along both axes
    const zOffset = billow * (1 - ny * ny * 0.85) * (1 - nx * nx * 0.25);
    pos.setZ(i, zOffset);
  }
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 1. MINIATURE "THE JACKDAW" BRIG MODEL (Photos 3–8)
// ============================================================================

export function buildJackdawShipModel(
  trackers: CollectibleTrackers,
  enableShadows: boolean,
  worldPos: THREE.Vector3,
): InspectableCollectible {
  const group = new THREE.Group();
  group.position.copy(worldPos);
  group.rotation.y = 0.24;

  // Materials matching the bronze-wood & polished mahogany collector model in Photos 3–8
  const mahoganyMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#472417',
      roughness: 0.34,
      metalness: 0.08,
    }),
  );
  const hullBronzeMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7A6C58',
      roughness: 0.42,
      metalness: 0.44,
    }),
  );
  const hullDarkMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#524637',
      roughness: 0.52,
      metalness: 0.36,
    }),
  );
  const brassMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#C7A252',
      roughness: 0.28,
      metalness: 0.86,
    }),
  );
  const sailMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E7E4DC',
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const lanternGlowMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FDE68A',
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 0.65,
      roughness: 0.3,
    }),
  );

  // 1. Tiered polished mahogany display plinth
  const plinthBot = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.46, 0.016, 0.165)),
    mahoganyMat,
  );
  plinthBot.position.set(0, 0.008, 0);
  plinthBot.castShadow = enableShadows;
  plinthBot.receiveShadow = enableShadows;
  group.add(plinthBot);

  const plinthMid = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.43, 0.014, 0.145)),
    mahoganyMat,
  );
  plinthMid.position.set(0, 0.023, 0);
  group.add(plinthMid);

  const plinthTop = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.40, 0.012, 0.125)),
    mahoganyMat,
  );
  plinthTop.position.set(0, 0.036, 0);
  group.add(plinthTop);

  // Angled brass "THE JACKDAW" nameplate on front plinth bevel
  const plaqueTex = trackers.trackTex(
    createNameplateTexture('THE JACKDAW', null, '#B89342', '#7C5D1F', '#291D08'),
  );
  const plaqueMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.34,
      metalness: 0.7,
    }),
  );
  const plaqueMesh = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.11, 0.024, 0.008)),
    plaqueMat,
  );
  plinthTop.updateMatrix();
  plaqueMesh.position.set(0, 0.044, 0.064);
  plaqueMesh.rotation.x = -0.36;
  group.add(plaqueMesh);

  // Twin turned brass support pedestals lifting the keel cleanly above the plinth
  const pedGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.006, 0.011, 0.042, 12));
  for (const px of [-0.11, 0.11]) {
    const ped = new THREE.Mesh(pedGeo, brassMat);
    ped.position.set(px, 0.06, 0);
    group.add(ped);
  }

  // 2. Sculpted Brig Hull (oriented with bow pointing left -X, stern right +X like Photo 3)
  const hullGroup = new THREE.Group();
  hullGroup.position.set(0, 0.082, 0);
  group.add(hullGroup);

  // Keel spine + lower curved hull belly
  const keelShape = new THREE.Shape();
  keelShape.moveTo(-0.24, 0.02); // prow tip
  keelShape.quadraticCurveTo(-0.20, 0.0, -0.15, 0.0);
  keelShape.lineTo(0.19, 0.0); // stern keel
  keelShape.lineTo(0.22, 0.085); // stern transom rise
  keelShape.lineTo(0.12, 0.085); // quarterdeck edge
  keelShape.lineTo(0.08, 0.068); // main waist deck
  keelShape.lineTo(-0.14, 0.068); // forecastle step
  keelShape.lineTo(-0.21, 0.084); // prow rail
  keelShape.quadraticCurveTo(-0.26, 0.056, -0.24, 0.02);

  const hullCore = new THREE.Mesh(
    trackers.trackGeo(
      new THREE.ExtrudeGeometry(keelShape, {
        depth: 0.086,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.008,
        bevelSegments: 2,
      }),
    ),
    hullBronzeMat,
  );
  hullCore.position.set(0, 0, -0.043);
  hullCore.castShadow = enableShadows;
  hullCore.receiveShadow = enableShadows;
  hullGroup.add(hullCore);

  // Side timber strakes / bulwark rails & recessed wooden deck
  const mainDeck = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.30, 0.008, 0.088)),
    hullDarkMat,
  );
  mainDeck.position.set(-0.01, 0.072, 0);
  hullGroup.add(mainDeck);

  // Stern cabin gallery with ornate transom window trim & dual glowing stern lanterns
  const sternCabin = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.068, 0.042, 0.098)),
    hullDarkMat,
  );
  sternCabin.position.set(0.185, 0.086, 0);
  hullGroup.add(sternCabin);

  const sternWindowTrim = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.008, 0.022, 0.078)),
    brassMat,
  );
  sternWindowTrim.position.set(0.221, 0.089, 0);
  hullGroup.add(sternWindowTrim);

  const lanternGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.006, 0.005, 0.018, 8));
  for (const lz of [-0.036, 0.036]) {
    const lantern = new THREE.Mesh(lanternGeo, lanternGlowMat);
    lantern.position.set(0.222, 0.114, lz);
    hullGroup.add(lantern);
  }

  // Stern rudder blade
  const rudder = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.024, 0.056, 0.012)),
    hullDarkMat,
  );
  rudder.position.set(0.205, 0.028, 0);
  hullGroup.add(rudder);

  // Cutwater figurehead prow & long upward-angled bowsprit extending left (-X)
  const bowsprit = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.004, 0.009, 0.25, 10)),
    hullBronzeMat,
  );
  bowsprit.rotation.z = Math.PI / 2 - 0.34;
  bowsprit.position.set(-0.275, 0.118, 0);
  hullGroup.add(bowsprit);

  // Broadside cannon barrels (5 per side = 10 cannons)
  const cannonGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.004, 0.005, 0.024, 8));
  for (let i = 0; i < 5; i++) {
    const cx = -0.11 + i * 0.055;
    for (const side of [-1, 1]) {
      const cannon = new THREE.Mesh(cannonGeo, hullDarkMat);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(cx, 0.068, side * 0.054);
      hullGroup.add(cannon);
    }
  }

  // 3. Twin Masts (Foremast at x=-0.085, Mainmast at x=+0.065), Crow's Nests, Yardarms & Curved Sails
  const mastConfigs = [
    { x: -0.085, h: 0.36, yards: [0.15, 0.24, 0.31], widths: [0.15, 0.12, 0.085] },
    { x: 0.068, h: 0.39, yards: [0.16, 0.26, 0.34], widths: [0.16, 0.13, 0.09] },
  ];

  for (const m of mastConfigs) {
    // Vertical mast spar
    const mast = new THREE.Mesh(
      trackers.trackGeo(new THREE.CylinderGeometry(0.004, 0.0085, m.h, 10)),
      hullBronzeMat,
    );
    mast.position.set(m.x, 0.07 + m.h / 2, 0);
    mast.castShadow = enableShadows;
    hullGroup.add(mast);

    // Fighting top (crow's nest platform)
    const crowNest = new THREE.Mesh(
      trackers.trackGeo(new THREE.BoxGeometry(0.028, 0.008, 0.042)),
      hullDarkMat,
    );
    crowNest.position.set(m.x, 0.07 + m.yards[1] - 0.012, 0);
    hullGroup.add(crowNest);

    // 3 horizontal yardarms + billowing cream-white square sails
    for (let yi = 0; yi < m.yards.length; yi++) {
      const yPos = 0.07 + m.yards[yi];
      const yWidth = m.widths[yi];

      const yard = new THREE.Mesh(
        trackers.trackGeo(new THREE.CylinderGeometry(0.003, 0.003, yWidth + 0.02, 8)),
        hullBronzeMat,
      );
      yard.rotation.x = Math.PI / 2;
      yard.position.set(m.x, yPos, 0);
      hullGroup.add(yard);

      const sailH = yi === 0 ? 0.088 : yi === 1 ? 0.076 : 0.056;
      const sail = new THREE.Mesh(
        trackers.trackGeo(createCurvedSailGeometry(yWidth * 0.94, sailH, 0.026)),
        sailMat,
      );
      // Orient square sail billowing forward (-X) along ship heading
      sail.rotation.y = -Math.PI / 2;
      sail.position.set(m.x - 0.006, yPos - sailH / 2 - 0.004, 0);
      sail.castShadow = enableShadows;
      hullGroup.add(sail);
    }
  }

  // Forward triangular jib sails rigged from bowsprit to foremast
  const jibShape1 = new THREE.Shape();
  jibShape1.moveTo(0, 0);
  jibShape1.lineTo(0.18, 0.16);
  jibShape1.lineTo(0.16, -0.02);
  jibShape1.closePath();
  const jib1 = new THREE.Mesh(
    trackers.trackGeo(new THREE.ShapeGeometry(jibShape1)),
    sailMat,
  );
  jib1.position.set(-0.35, 0.14, 0.002);
  hullGroup.add(jib1);

  const jibShape2 = new THREE.Shape();
  jibShape2.moveTo(0, 0);
  jibShape2.lineTo(0.16, 0.13);
  jibShape2.lineTo(0.14, -0.02);
  jibShape2.closePath();
  const jib2 = new THREE.Mesh(
    trackers.trackGeo(new THREE.ShapeGeometry(jibShape2)),
    sailMat,
  );
  jib2.position.set(-0.29, 0.125, -0.002);
  hullGroup.add(jib2);

  // Aft gaff spanker sail off the mainmast toward the stern
  const spankerShape = new THREE.Shape();
  spankerShape.moveTo(0, 0);
  spankerShape.lineTo(0.15, 0.04);
  spankerShape.lineTo(0.12, 0.16);
  spankerShape.lineTo(0, 0.13);
  spankerShape.closePath();
  const spanker = new THREE.Mesh(
    trackers.trackGeo(new THREE.ShapeGeometry(spankerShape)),
    sailMat,
  );
  spanker.position.set(0.072, 0.115, 0);
  hullGroup.add(spanker);

  // 4. Black Jolly Roger Flag flying proudly at mainmast top
  const flagTex = trackers.trackTex(createJollyRogerTexture());
  const flagMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      map: flagTex,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const jollyFlag = new THREE.Mesh(
    trackers.trackGeo(createCurvedSailGeometry(0.068, 0.044, 0.008)),
    flagMat,
  );
  jollyFlag.position.set(0.104, 0.435, 0);
  hullGroup.add(jollyFlag);

  // 5. Crisp Taut Standing Rigging Lines (single lightweight LineSegments draw call)
  const riggingPts: number[] = [
    // Bowsprit tip to foremast top
    -0.385, 0.156, 0, -0.085, 0.425, 0,
    // Bowsprit mid to foremast mid
    -0.30, 0.126, 0, -0.085, 0.31, 0,
    // Foremast top to mainmast top
    -0.085, 0.425, 0, 0.068, 0.455, 0,
    // Foremast mid to mainmast mid
    -0.085, 0.31, 0, 0.068, 0.33, 0,
    // Mainmast top to stern rail
    0.068, 0.455, 0, 0.21, 0.11, 0,
    // Foremast port & starboard shrouds
    -0.085, 0.30, 0, -0.095, 0.075, 0.046,
    -0.085, 0.30, 0, -0.095, 0.075, -0.046,
    -0.085, 0.30, 0, -0.072, 0.075, 0.046,
    -0.085, 0.30, 0, -0.072, 0.075, -0.046,
    // Mainmast port & starboard shrouds
    0.068, 0.32, 0, 0.056, 0.075, 0.046,
    0.068, 0.32, 0, 0.056, 0.075, -0.046,
    0.068, 0.32, 0, 0.082, 0.075, 0.046,
    0.068, 0.32, 0, 0.082, 0.075, -0.046,
  ];
  const rigGeo = trackers.trackGeo(new THREE.BufferGeometry());
  rigGeo.setAttribute('position', new THREE.Float32BufferAttribute(riggingPts, 3));
  const rigMat = trackers.trackMat(
    new THREE.LineBasicMaterial({ color: '#9C8E78', transparent: true, opacity: 0.72 }),
  );
  hullGroup.add(new THREE.LineSegments(rigGeo, rigMat));

  const title = 'The Jackdaw · Brig Model';
  const subtitle = "Assassin's Creed IV: Black Flag";
  const description =
    'Click to inspect 360° · Mahogany plinth, bronze hull, cannons & Jolly Roger';

  trackers.tagInteractive(group, {
    interactType: 'collectible',
    collectibleId: 'jackdaw',
    title,
    description: 'Click to inspect close-up · Drag to orbit, scroll to zoom',
  });

  const focusTarget = worldPos.clone().add(new THREE.Vector3(-0.02, 0.26, 0));
  const inspectCameraPos = focusTarget.clone().add(new THREE.Vector3(0.14, 0.14, 0.86));

  return {
    id: 'jackdaw',
    title,
    subtitle,
    description,
    group,
    focusTarget,
    inspectCameraPos,
    minDistance: 0.42,
    maxDistance: 1.45,
  };
}

// ============================================================================
// 2. EDWARD KENWAY COLLECTOR'S STATUE (Photo 2)
// ============================================================================

export function buildEdwardKenwayFigurine(
  trackers: CollectibleTrackers,
  enableShadows: boolean,
  worldPos: THREE.Vector3,
): InspectableCollectible {
  const group = new THREE.Group();
  group.position.copy(worldPos);
  group.rotation.y = 0.16;

  // Authentic Black Flag full-color materials matching Photo 2
  const darkWoodMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#2E1E16', roughness: 0.54, metalness: 0.08 }),
  );
  const sandMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#8A6648', roughness: 0.9, metalness: 0.02 }),
  );
  const oceanFoamMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#D2E2E3', roughness: 0.42, metalness: 0.05 }),
  );
  const oceanWaterMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#4B6B73', roughness: 0.24, metalness: 0.15 }),
  );
  const whiteHoodMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#ECECE6', roughness: 0.82, metalness: 0.02 }),
  );
  const leatherBrownMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#5A3A28', roughness: 0.7, metalness: 0.08 }),
  );
  const coatBlueMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#4B667D', roughness: 0.78, metalness: 0.04 }),
  );
  const crimsonSashMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#992522', roughness: 0.74, metalness: 0.04 }),
  );
  const trouserMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#B4B0A8', roughness: 0.86, metalness: 0.02 }),
  );
  const skinMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#C99672', roughness: 0.68, metalness: 0.02 }),
  );
  const steelMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.24, metalness: 0.88 }),
  );
  const brassMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#C29A45', roughness: 0.32, metalness: 0.82 }),
  );

  // 1. Tiered circular dark-wood collector's base with ocean surf diorama
  const baseBot = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.118, 0.132, 0.026, 26)),
    darkWoodMat,
  );
  baseBot.position.set(0, 0.013, 0);
  baseBot.castShadow = enableShadows;
  baseBot.receiveShadow = enableShadows;
  group.add(baseBot);

  const baseMid = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.105, 0.114, 0.018, 24)),
    sandMat,
  );
  baseMid.position.set(0, 0.034, 0);
  group.add(baseMid);

  // Ocean surf crest & white sea foam swirling around boots
  const wavePool = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.086, 0.095, 0.014, 18)),
    oceanWaterMat,
  );
  wavePool.position.set(0.012, 0.044, 0.008);
  group.add(wavePool);

  const foamArc = new THREE.Mesh(
    trackers.trackGeo(new THREE.TorusGeometry(0.048, 0.014, 8, 16, Math.PI * 1.1)),
    oceanFoamMat,
  );
  foamArc.rotation.x = Math.PI / 2 - 0.22;
  foamArc.position.set(0, 0.056, -0.008);
  group.add(foamArc);

  // Front Black Flag weathered bronze nameplate
  const acPlaqueTex = trackers.trackTex(
    createNameplateTexture(
      "ASSASSIN'S CREED IV",
      'BLACK FLAG',
      '#46594F',
      '#241A12',
      '#101814',
    ),
  );
  const acPlaque = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.118, 0.034, 0.01)),
    trackers.trackMat(
      new THREE.MeshStandardMaterial({ map: acPlaqueTex, roughness: 0.56, metalness: 0.28 }),
    ),
  );
  acPlaque.position.set(0, 0.022, 0.124);
  acPlaque.rotation.x = -0.18;
  group.add(acPlaque);

  // 2. Striding Legs, Weathered Boots & Split Blue/Brown Assassin Coattails
  const figure = new THREE.Group();
  figure.position.set(0, 0.048, 0);
  group.add(figure);

  const bootGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.016, 0.019, 0.075, 10));
  const leftBoot = new THREE.Mesh(bootGeo, leatherBrownMat);
  leftBoot.position.set(0.022, 0.038, -0.012);
  leftBoot.rotation.x = -0.15;
  leftBoot.castShadow = enableShadows;
  figure.add(leftBoot);

  const rightBoot = new THREE.Mesh(bootGeo, leatherBrownMat);
  rightBoot.position.set(-0.022, 0.042, 0.014);
  rightBoot.rotation.x = 0.18;
  rightBoot.castShadow = enableShadows;
  figure.add(rightBoot);

  // Trousers & thighs
  const thighGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.02, 0.018, 0.075, 10));
  const leftThigh = new THREE.Mesh(thighGeo, trouserMat);
  leftThigh.position.set(0.02, 0.105, -0.006);
  figure.add(leftThigh);
  const rightThigh = new THREE.Mesh(thighGeo, trouserMat);
  rightThigh.position.set(-0.02, 0.108, 0.008);
  figure.add(rightThigh);

  // Split slate-blue Assassin coattails + billowing dark brown cloak behind
  const coatSkirtL = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.042, 0.115, 0.024)),
    coatBlueMat,
  );
  coatSkirtL.position.set(0.036, 0.105, 0.005);
  coatSkirtL.rotation.z = 0.22;
  coatSkirtL.castShadow = enableShadows;
  figure.add(coatSkirtL);

  const coatSkirtR = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.042, 0.115, 0.024)),
    coatBlueMat,
  );
  coatSkirtR.position.set(-0.036, 0.105, 0.005);
  coatSkirtR.rotation.z = -0.22;
  coatSkirtR.castShadow = enableShadows;
  figure.add(coatSkirtR);

  const windsweptCloak = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.095, 0.135, 0.016)),
    leatherBrownMat,
  );
  windsweptCloak.position.set(-0.048, 0.155, -0.034);
  windsweptCloak.rotation.z = -0.46;
  windsweptCloak.rotation.y = 0.28;
  windsweptCloak.castShadow = enableShadows;
  figure.add(windsweptCloak);

  // 3. Torso, Crimson Pirate Waist Sash, Weathered Leather Greatcoat & Crossed Flintlock Bandolier
  const torso = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.042, 0.034, 0.125, 14)),
    whiteHoodMat,
  );
  torso.position.set(0, 0.21, 0);
  torso.castShadow = enableShadows;
  figure.add(torso);

  const crimsonSash = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.038, 0.039, 0.036, 14)),
    crimsonSashMat,
  );
  crimsonSash.position.set(0, 0.165, 0);
  figure.add(crimsonSash);

  // Leather shoulder armor / greatcoat mantle & crossed chest bandolier
  const shoulderMantle = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.112, 0.042, 0.068)),
    leatherBrownMat,
  );
  shoulderMantle.position.set(0, 0.258, -0.004);
  shoulderMantle.castShadow = enableShadows;
  figure.add(shoulderMantle);

  const bandolier = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.016, 0.105, 0.072)),
    darkWoodMat,
  );
  bandolier.position.set(0, 0.225, 0.005);
  bandolier.rotation.z = 0.56;
  figure.add(bandolier);

  // Dual holstered chest flintlock pistols
  const chestGunGeo = trackers.trackGeo(new THREE.CylinderGeometry(0.005, 0.006, 0.056, 8));
  for (const ang of [0.72, -0.64]) {
    const holstered = new THREE.Mesh(chestGunGeo, steelMat);
    holstered.position.set(ang > 0 ? -0.012 : 0.014, 0.222, 0.042);
    holstered.rotation.z = ang;
    figure.add(holstered);
  }

  // 4. Head & Iconic Pointed White Assassin Hood
  const face = new THREE.Mesh(
    trackers.trackGeo(new THREE.SphereGeometry(0.025, 14, 12)),
    skinMat,
  );
  face.position.set(0, 0.298, 0.008);
  figure.add(face);

  const hoodCrown = new THREE.Mesh(
    trackers.trackGeo(new THREE.SphereGeometry(0.034, 14, 12)),
    whiteHoodMat,
  );
  hoodCrown.scale.set(0.95, 1.18, 1.08);
  hoodCrown.position.set(0, 0.308, -0.002);
  hoodCrown.castShadow = enableShadows;
  figure.add(hoodCrown);

  // Pointed Assassin hood beak overhanging brow
  const hoodBeak = new THREE.Mesh(
    trackers.trackGeo(new THREE.ConeGeometry(0.026, 0.032, 6)),
    whiteHoodMat,
  );
  hoodBeak.rotation.x = Math.PI / 2 + 0.35;
  hoodBeak.position.set(0, 0.326, 0.026);
  figure.add(hoodBeak);

  // 5. Right Arm (Swept Down Holding Curved Steel Cutlass)
  const rightArm = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.105, 10)),
    leatherBrownMat,
  );
  rightArm.position.set(-0.068, 0.205, 0.012);
  rightArm.rotation.z = -0.34;
  rightArm.castShadow = enableShadows;
  figure.add(rightArm);

  const rightHand = new THREE.Mesh(
    trackers.trackGeo(new THREE.SphereGeometry(0.012, 10, 8)),
    skinMat,
  );
  rightHand.position.set(-0.088, 0.155, 0.018);
  figure.add(rightHand);

  // Curved Pirate Cutlass blade + brass basket hilt
  const swordGroup = new THREE.Group();
  swordGroup.position.set(-0.088, 0.155, 0.018);
  swordGroup.rotation.z = -1.08;
  swordGroup.rotation.y = 0.2;
  const hiltGuard = new THREE.Mesh(
    trackers.trackGeo(new THREE.TorusGeometry(0.014, 0.003, 6, 12, Math.PI)),
    brassMat,
  );
  hiltGuard.position.set(0, -0.008, 0);
  swordGroup.add(hiltGuard);
  const cutlassBlade = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.008, 0.185, 0.003)),
    steelMat,
  );
  cutlassBlade.position.set(0, -0.105, 0);
  cutlassBlade.castShadow = enableShadows;
  swordGroup.add(cutlassBlade);
  figure.add(swordGroup);

  // 6. Left Arm (Extended Outward Aiming Long Flintlock Pistol!)
  const leftArm = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.115, 10)),
    leatherBrownMat,
  );
  leftArm.position.set(0.084, 0.246, 0.016);
  leftArm.rotation.z = Math.PI / 2 - 0.12;
  leftArm.castShadow = enableShadows;
  figure.add(leftArm);

  const leftHand = new THREE.Mesh(
    trackers.trackGeo(new THREE.SphereGeometry(0.012, 10, 8)),
    skinMat,
  );
  leftHand.position.set(0.142, 0.242, 0.02);
  figure.add(leftHand);

  // Aimed Flintlock Pistol (wooden stock + steel barrel)
  const pistolStock = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.036, 0.014, 0.01)),
    darkWoodMat,
  );
  pistolStock.position.set(0.156, 0.24, 0.02);
  figure.add(pistolStock);

  const pistolBarrel = new THREE.Mesh(
    trackers.trackGeo(new THREE.CylinderGeometry(0.0045, 0.0055, 0.072, 8)),
    steelMat,
  );
  pistolBarrel.rotation.z = Math.PI / 2;
  pistolBarrel.position.set(0.186, 0.245, 0.02);
  figure.add(pistolBarrel);

  const title = 'Edward Kenway · Collector Statue';
  const subtitle = "Assassin's Creed IV: Black Flag";
  const description =
    'Click to inspect 360° · White Assassin hood, cutlass, flintlock & ocean-surf base';

  trackers.tagInteractive(group, {
    interactType: 'collectible',
    collectibleId: 'edward-kenway',
    title,
    description: 'Click to inspect close-up · Drag to orbit, scroll to zoom',
  });

  const focusTarget = worldPos.clone().add(new THREE.Vector3(0.01, 0.21, 0));
  const inspectCameraPos = focusTarget.clone().add(new THREE.Vector3(0.08, 0.08, 0.68));

  return {
    id: 'edward-kenway',
    title,
    subtitle,
    description,
    group,
    focusTarget,
    inspectCameraPos,
    minDistance: 0.34,
    maxDistance: 1.2,
  };
}

// ============================================================================
// 3. CHIIKAWA QUARTET FIGURINES — Hachiware, Usagi, Chiikawa, Kurimanju (Photo 1)
// ============================================================================

export function buildChiikawaQuartet(
  trackers: CollectibleTrackers,
  enableShadows: boolean,
  worldPos: THREE.Vector3,
): InspectableCollectible {
  const group = new THREE.Group();
  group.position.copy(worldPos);

  const characters: Array<{
    key: 'hachiware' | 'usagi' | 'chiikawa' | 'kurimanju';
    x: number;
    bodyColor: string;
    rotY: number;
  }> = [
    { key: 'hachiware', x: -0.36, bodyColor: '#F8F8F6', rotY: 0.14 },
    { key: 'usagi', x: -0.12, bodyColor: '#FDE4BF', rotY: 0.05 },
    { key: 'chiikawa', x: 0.12, bodyColor: '#FAFAF8', rotY: -0.05 },
    { key: 'kurimanju', x: 0.36, bodyColor: '#F3DAB8', rotY: -0.14 },
  ];

  const blueEarMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#38A3F1', roughness: 0.56, metalness: 0.02 }),
  );
  const pinkInnerMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#F9B4C4', roughness: 0.62, metalness: 0.02 }),
  );
  const silverCanMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({ color: '#B4B8C0', roughness: 0.32, metalness: 0.78 }),
  );

  for (const ch of characters) {
    const fig = new THREE.Group();
    fig.position.set(ch.x, 0, 0);
    fig.rotation.y = ch.rotY;

    const bodyMat = trackers.trackMat(
      new THREE.MeshStandardMaterial({
        color: ch.bodyColor,
        roughness: 0.6,
        metalness: 0.02,
      }),
    );

    const headTex = trackers.trackTex(createChiikawaHeadTexture(ch.key));
    const headMat = trackers.trackMat(
      new THREE.MeshStandardMaterial({
        map: headTex,
        roughness: 0.55,
        metalness: 0.02,
      }),
    );

    // Seated plump chibi body
    const torso = new THREE.Mesh(
      trackers.trackGeo(new THREE.SphereGeometry(0.052, 18, 14)),
      bodyMat,
    );
    torso.scale.set(1.06, 0.88, 0.96);
    torso.position.set(0, 0.044, 0);
    torso.castShadow = enableShadows;
    torso.receiveShadow = enableShadows;
    fig.add(torso);

    // Little stubby seated legs facing forward
    const footGeo = trackers.trackGeo(new THREE.CapsuleGeometry(0.013, 0.018, 6, 10));
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(footGeo, bodyMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(side * 0.026, 0.014, 0.036);
      fig.add(foot);
    }

    // Little chibi arms (Usagi raises arms gleefully; others tuck softly in front)
    const armGeo = trackers.trackGeo(new THREE.CapsuleGeometry(0.011, 0.024, 6, 10));
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, bodyMat);
      if (ch.key === 'usagi') {
        arm.position.set(side * 0.056, 0.058, 0.022);
        arm.rotation.z = side * -0.78;
      } else {
        arm.position.set(side * 0.036, 0.054, 0.04);
        arm.rotation.z = side * 0.95;
      }
      fig.add(arm);
    }

    // Iconic big round chibi head (rotated -PI/2 so UV center u=0.5 faces +Z viewer)
    const head = new THREE.Mesh(
      trackers.trackGeo(new THREE.SphereGeometry(0.068, 22, 18)),
      headMat,
    );
    head.scale.set(1.12, 0.96, 0.98);
    head.rotation.y = -Math.PI / 2;
    head.position.set(0, 0.122, 0);
    head.castShadow = enableShadows;
    head.receiveShadow = enableShadows;
    fig.add(head);

    // Character-specific ears & accessories matching Photo 1!
    if (ch.key === 'hachiware') {
      // Pointed sky-blue cat ears
      const earGeo = trackers.trackGeo(new THREE.ConeGeometry(0.025, 0.044, 12));
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, blueEarMat);
        ear.position.set(side * 0.044, 0.184, 0);
        ear.rotation.z = side * -0.22;
        ear.castShadow = enableShadows;
        fig.add(ear);
      }
    } else if (ch.key === 'usagi') {
      // Tall iconic upright bunny ears with soft pink inner recesses
      const earGeo = trackers.trackGeo(new THREE.CapsuleGeometry(0.015, 0.068, 8, 12));
      const innerGeo = trackers.trackGeo(new THREE.CapsuleGeometry(0.008, 0.052, 6, 10));
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, bodyMat);
        ear.position.set(side * 0.022, 0.222, 0);
        ear.castShadow = enableShadows;
        fig.add(ear);

        const inner = new THREE.Mesh(innerGeo, pinkInnerMat);
        inner.position.set(side * 0.022, 0.222, 0.01);
        fig.add(inner);
      }
    } else if (ch.key === 'chiikawa') {
      // Tiny cute round white ears
      const earGeo = trackers.trackGeo(new THREE.SphereGeometry(0.016, 12, 10));
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, bodyMat);
        ear.position.set(side * 0.048, 0.182, 0);
        ear.castShadow = enableShadows;
        fig.add(ear);
      }
    } else if (ch.key === 'kurimanju') {
      // Tiny side ears + iconic miniature silver drink can held in front
      const earGeo = trackers.trackGeo(new THREE.SphereGeometry(0.013, 10, 8));
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, bodyMat);
        ear.position.set(side * 0.072, 0.145, 0);
        fig.add(ear);
      }
      const drinkCan = new THREE.Mesh(
        trackers.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.032, 12)),
        silverCanMat,
      );
      drinkCan.position.set(-0.014, 0.048, 0.054);
      drinkCan.rotation.z = 0.14;
      fig.add(drinkCan);
    }

    group.add(fig);
  }

  const title = 'Chiikawa Quartet Figurines';
  const subtitle = 'Hachiware · Usagi · Chiikawa · Kurimanju';
  const description =
    'Click to inspect close-up · Full-color monitor-top chibi squad';

  trackers.tagInteractive(group, {
    interactType: 'collectible',
    collectibleId: 'chiikawa-quartet',
    title,
    description: 'Click to inspect close-up · Drag to orbit, scroll to zoom',
  });

  const focusTarget = worldPos.clone().add(new THREE.Vector3(0, 0.12, 0));
  const inspectCameraPos = focusTarget.clone().add(new THREE.Vector3(0, 0.12, 0.92));

  return {
    id: 'chiikawa-quartet',
    title,
    subtitle,
    description,
    group,
    focusTarget,
    inspectCameraPos,
    minDistance: 0.45,
    maxDistance: 1.5,
  };
}
