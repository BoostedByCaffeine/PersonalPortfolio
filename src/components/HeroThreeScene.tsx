'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface ParticleSeed {
  radius: number;
  theta: number;
  phi: number;
  speed: number;
  bobAmp: number;
  bobFreq: number;
  scale: number;
  rotSpeedX: number;
  rotSpeedY: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createMicroGrainTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imageData = ctx.createImageData(size, size);
    const data = imageData.data;
    let seed = 4219;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const noise = 112 + ((seed >>> 24) & 31);
      data[i] = noise;
      data[i + 1] = noise;
      data[i + 2] = noise;
      data[i + 3] = 255;
    }
    ctx.putImageData(imageData, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.needsUpdate = true;
  return texture;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.48,
    );
    gradient.addColorStop(0, 'rgba(9, 9, 11, 0.34)');
    gradient.addColorStop(0.5, 'rgba(24, 24, 27, 0.14)');
    gradient.addColorStop(1, 'rgba(24, 24, 27, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createDeterministicSeeds(count: number, offsetSeed: number): ParticleSeed[] {
  const seeds: ParticleSeed[] = [];
  let s = offsetSeed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };

  for (let i = 0; i < count; i++) {
    seeds.push({
      radius: 2.05 + rand() * 1.95,
      theta: rand() * Math.PI * 2,
      phi: 0.35 + rand() * (Math.PI - 0.7),
      speed: (0.045 + rand() * 0.08) * (i % 2 === 0 ? 1 : -1),
      bobAmp: 0.06 + rand() * 0.12,
      bobFreq: 0.35 + rand() * 0.45,
      scale: 0.55 + rand() * 0.9,
      rotSpeedX: (rand() - 0.5) * 0.7,
      rotSpeedY: (rand() - 0.5) * 0.7,
    });
  }
  return seeds;
}

export default function HeroThreeScene() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const mount = canvasMountRef.current;
    if (!container || !mount) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let envRenderTarget: THREE.WebGLRenderTarget | null = null;
    let frameId = 0;
    let timeoutId = 0;
    let disposed = false;
    let isVisible = true;
    let isRunning = false;

    const disposables: Array<{ dispose: () => void }> = [];

    try {
      const isSoftwareGl = detectSoftwareWebGL();

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });

      const glContext = renderer.getContext();
      if (!glContext) {
        throw new Error('WebGL context unavailable');
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      );
      renderer.shadowMap.enabled = false;

      const domElement = renderer.domElement;
      domElement.style.width = '100%';
      domElement.style.height = '100%';
      domElement.style.display = 'block';
      domElement.style.opacity = prefersReducedMotion ? '1' : '0';
      domElement.style.transition = prefersReducedMotion
        ? 'none'
        : 'opacity 550ms cubic-bezier(0.22, 1, 0.36, 1)';
      domElement.setAttribute('aria-hidden', 'true');
      mount.innerHTML = '';
      mount.appendChild(domElement);

      scene = new THREE.Scene();

      // Studio PBR reflections via procedural RoomEnvironment (zero external HDRI)
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRenderTarget.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();

      const initialWidth = Math.max(container.clientWidth, 1);
      const initialHeight = Math.max(container.clientHeight, 1);
      camera = new THREE.PerspectiveCamera(
        38,
        initialWidth / initialHeight,
        0.1,
        100,
      );
      camera.position.set(0, 0.08, 7.6);

      // Strict monochrome studio lighting rig
      const hemiLight = new THREE.HemisphereLight(0xfafafa, 0xd4d4d8, 1.0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
      keyLight.position.set(5.5, 6.5, 5.5);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xe4e4e7, 1.55);
      rimLight.position.set(-5.8, 2.6, -4.6);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight(0xf4f4f5, 0.6);
      fillLight.position.set(2.0, -4.2, 3.2);
      scene.add(fillLight);

      // Root anchor positioned responsively so left-aligned hero typography stays 100% legible
      const rootGroup = new THREE.Group();
      scene.add(rootGroup);

      // Sculpture composite group (multi-part architectural monolith)
      const sculptureGroup = new THREE.Group();
      rootGroup.add(sculptureGroup);

      // Procedural micro-grain bump/roughness texture for tactile matte obsidian
      const grainTexture = createMicroGrainTexture();
      grainTexture.anisotropy = Math.min(
        4,
        renderer.capabilities.getMaxAnisotropy(),
      );
      disposables.push(grainTexture);

      // Part 1: Inner matte obsidian faceted icosahedron core
      const coreGroup = new THREE.Group();
      sculptureGroup.add(coreGroup);

      const coreGeo = new THREE.IcosahedronGeometry(1.06, 1);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.62,
        metalness: 0.16,
        flatShading: true,
        bumpMap: grainTexture,
        bumpScale: 0.012,
        roughnessMap: grainTexture,
        envMapIntensity: 0.9,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreGroup.add(coreMesh);
      disposables.push(coreGeo, coreMat);

      // Part 2: Crisp facet edge lines emphasizing obsidian planes
      const coreEdgesGeo = new THREE.EdgesGeometry(coreGeo, 14);
      const coreEdgesMat = new THREE.LineBasicMaterial({
        color: 0x52525b,
        transparent: true,
        opacity: 0.45,
      });
      const coreEdges = new THREE.LineSegments(coreEdgesGeo, coreEdgesMat);
      coreEdges.scale.setScalar(1.003);
      coreGroup.add(coreEdges);
      disposables.push(coreEdgesGeo, coreEdgesMat);

      // Part 3: Machined polar finials (LatheGeometry) & core axis spindle
      const capProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.16, 0.0),
        new THREE.Vector2(0.14, 0.05),
        new THREE.Vector2(0.08, 0.11),
        new THREE.Vector2(0.035, 0.19),
        new THREE.Vector2(0.0, 0.21),
      ];
      const capGeo = new THREE.LatheGeometry(capProfile, 24);
      const brushedSilverMat = new THREE.MeshStandardMaterial({
        color: 0xa1a1aa,
        roughness: 0.24,
        metalness: 0.78,
        envMapIntensity: 1.2,
      });
      const topCap = new THREE.Mesh(capGeo, brushedSilverMat);
      topCap.position.set(0, 1.04, 0);
      coreGroup.add(topCap);

      const bottomCap = new THREE.Mesh(capGeo, brushedSilverMat);
      bottomCap.position.set(0, -1.04, 0);
      bottomCap.rotation.x = Math.PI;
      coreGroup.add(bottomCap);

      const spindleGeo = new THREE.CylinderGeometry(0.018, 0.018, 2.58, 12);
      const spindleMesh = new THREE.Mesh(spindleGeo, brushedSilverMat);
      coreGroup.add(spindleMesh);
      disposables.push(capGeo, spindleGeo, brushedSilverMat);

      // Part 4: Secondary machined satin-graphite gimbal bands
      const gimbalGroup = new THREE.Group();
      sculptureGroup.add(gimbalGroup);

      const satinGraphiteMat = new THREE.MeshStandardMaterial({
        color: 0x27272a,
        roughness: 0.28,
        metalness: 0.62,
        envMapIntensity: 1.15,
      });
      const ringPrimaryGeo = new THREE.TorusGeometry(1.36, 0.022, 16, 84);
      const ringPrimary = new THREE.Mesh(ringPrimaryGeo, satinGraphiteMat);
      ringPrimary.rotation.set(Math.PI * 0.38, Math.PI * 0.15, 0);
      gimbalGroup.add(ringPrimary);

      const ringSecondaryGeo = new THREE.TorusGeometry(1.45, 0.013, 14, 84);
      const ringSecondary = new THREE.Mesh(ringSecondaryGeo, brushedSilverMat);
      ringSecondary.rotation.set(-Math.PI * 0.26, Math.PI * 0.42, Math.PI * 0.12);
      gimbalGroup.add(ringSecondary);
      disposables.push(ringPrimaryGeo, ringSecondaryGeo, satinGraphiteMat);

      // Part 5: Delicate outer geodesic wireframe cage in soft mid-gray (#A1A1AA)
      const cageSourceGeo = new THREE.IcosahedronGeometry(1.66, 1);
      const cageEdgesGeo = new THREE.EdgesGeometry(cageSourceGeo, 1);
      cageSourceGeo.dispose();

      const cageMat = new THREE.LineBasicMaterial({
        color: 0xa1a1aa,
        transparent: true,
        opacity: 0.78,
      });
      const cageLines = new THREE.LineSegments(cageEdgesGeo, cageMat);
      cageLines.rotation.set(0.32, 0.48, 0.14);
      sculptureGroup.add(cageLines);
      disposables.push(cageEdgesGeo, cageMat);

      // Part 6: Outer calibrated orbit halo + 12 instanced architectural ticks
      const haloGroup = new THREE.Group();
      haloGroup.rotation.set(Math.PI * 0.43, -0.22, 0.18);
      sculptureGroup.add(haloGroup);

      const haloRingGeo = new THREE.TorusGeometry(2.04, 0.008, 10, 96);
      const haloRingMat = new THREE.MeshStandardMaterial({
        color: 0xd4d4d8,
        roughness: 0.4,
        metalness: 0.35,
      });
      const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
      haloGroup.add(haloRing);
      disposables.push(haloRingGeo, haloRingMat);

      const tickGeo = new THREE.OctahedronGeometry(0.036, 0);
      const tickMat = new THREE.MeshStandardMaterial({
        color: 0x52525b,
        roughness: 0.35,
        metalness: 0.55,
      });
      const tickCount = 12;
      const tickInstanced = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
      const scratchDummy = new THREE.Object3D();
      for (let i = 0; i < tickCount; i++) {
        const angle = (i / tickCount) * Math.PI * 2;
        scratchDummy.position.set(
          Math.cos(angle) * 2.04,
          Math.sin(angle) * 2.04,
          0,
        );
        scratchDummy.rotation.set(0, 0, angle);
        scratchDummy.scale.setScalar(i % 3 === 0 ? 1.25 : 0.78);
        scratchDummy.updateMatrix();
        tickInstanced.setMatrixAt(i, scratchDummy.matrix);
      }
      tickInstanced.instanceMatrix.needsUpdate = true;
      tickInstanced.computeBoundingSphere();
      haloGroup.add(tickInstanced);
      disposables.push(tickGeo, tickMat);

      // Part 7: Floating monochrome geometric accent particles (octahedra + thin rings)
      const dotSeeds = createDeterministicSeeds(32, 1337);
      const dotGeo = new THREE.OctahedronGeometry(0.038, 0);
      const dotMat = new THREE.MeshStandardMaterial({
        color: 0xd4d4d8,
        roughness: 0.55,
        metalness: 0.25,
      });
      const dotParticles = new THREE.InstancedMesh(dotGeo, dotMat, dotSeeds.length);
      dotParticles.frustumCulled = false;
      rootGroup.add(dotParticles);
      disposables.push(dotGeo, dotMat);

      const ringSeeds = createDeterministicSeeds(12, 8821);
      const microRingGeo = new THREE.TorusGeometry(0.085, 0.008, 8, 20);
      const microRingMat = new THREE.MeshStandardMaterial({
        color: 0xa1a1aa,
        roughness: 0.45,
        metalness: 0.4,
      });
      const ringParticles = new THREE.InstancedMesh(
        microRingGeo,
        microRingMat,
        ringSeeds.length,
      );
      ringParticles.frustumCulled = false;
      rootGroup.add(ringParticles);
      disposables.push(microRingGeo, microRingMat);

      // Part 8: Soft radial contact shadow plane beneath sculpture for grounded presence
      const shadowTex = createContactShadowTexture();
      const shadowGeo = new THREE.PlaneGeometry(3.5, 3.5);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.set(0, -2.18, 0);
      rootGroup.add(shadowPlane);
      disposables.push(shadowTex, shadowGeo, shadowMat);

      // Responsive placement helper
      let baseX = 1.68;
      let baseY = 0.04;
      let baseScale = 1.0;

      const updateResponsiveLayout = (width: number, height: number) => {
        if (!camera || !renderer) return;
        const safeW = Math.max(width, 1);
        const safeH = Math.max(height, 1);
        camera.aspect = safeW / safeH;
        camera.updateProjectionMatrix();
        renderer.setSize(safeW, safeH, false);

        if (safeW >= 1280) {
          baseX = 1.92;
          baseY = 0.04;
          baseScale = 1.02;
        } else if (safeW >= 1024) {
          baseX = 1.68;
          baseY = 0.02;
          baseScale = 0.92;
        } else if (safeW >= 768) {
          baseX = 1.25;
          baseY = 0.0;
          baseScale = 0.8;
        } else {
          // Softly framed at reduced scale on mobile without crowding text
          baseX = 0.35;
          baseY = 1.15;
          baseScale = 0.58;
        }

        rootGroup.scale.setScalar(baseScale);
      };

      updateResponsiveLayout(initialWidth, initialHeight);

      // Pre-warm shaders on GPU devices
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Reusable update for floating accent instances (zero per-frame allocations)
      const updateAccentInstances = (elapsed: number) => {
        for (let i = 0; i < dotSeeds.length; i++) {
          const p = dotSeeds[i];
          const angle = p.theta + elapsed * p.speed;
          const sinPhi = Math.sin(p.phi);
          scratchDummy.position.set(
            Math.cos(angle) * sinPhi * p.radius,
            Math.cos(p.phi) * p.radius +
              Math.sin(elapsed * p.bobFreq + i) * p.bobAmp,
            Math.sin(angle) * sinPhi * p.radius * 0.72,
          );
          scratchDummy.rotation.set(
            elapsed * p.rotSpeedX + i,
            elapsed * p.rotSpeedY + i * 0.5,
            0,
          );
          scratchDummy.scale.setScalar(p.scale);
          scratchDummy.updateMatrix();
          dotParticles.setMatrixAt(i, scratchDummy.matrix);
        }
        dotParticles.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < ringSeeds.length; i++) {
          const p = ringSeeds[i];
          const angle = p.theta + elapsed * p.speed * 0.75;
          const sinPhi = Math.sin(p.phi);
          scratchDummy.position.set(
            Math.cos(angle) * sinPhi * p.radius,
            Math.cos(p.phi) * p.radius +
              Math.cos(elapsed * p.bobFreq + i) * p.bobAmp,
            Math.sin(angle) * sinPhi * p.radius * 0.65,
          );
          scratchDummy.rotation.set(
            elapsed * p.rotSpeedX + i * 0.7,
            elapsed * p.rotSpeedY + 0.4,
            i * 0.3,
          );
          scratchDummy.scale.setScalar(p.scale);
          scratchDummy.updateMatrix();
          ringParticles.setMatrixAt(i, scratchDummy.matrix);
        }
        ringParticles.instanceMatrix.needsUpdate = true;
      };

      // Pointer & scroll state (damped inside loop)
      const pointerTarget = { x: 0, y: 0 };
      const pointerCurrent = { x: 0, y: 0 };
      let scrollTarget = 0;
      let scrollCurrent = 0;
      let lastScrollY = window.scrollY;
      let scrollVelocity = 0;
      let gimbalImpulseOffset = 0;

      const handlePointerMove = (event: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
        pointerTarget.x = Math.max(-1, Math.min(1, nx));
        pointerTarget.y = Math.max(-1, Math.min(1, ny));
      };

      const handlePointerReset = () => {
        pointerTarget.x = 0;
        pointerTarget.y = 0;
      };

      const handleScroll = () => {
        const heroHeight = Math.max(container.clientHeight, 1);
        const currentY = window.scrollY;
        const deltaY = currentY - lastScrollY;
        lastScrollY = currentY;
        const clampedDelta = Math.max(-2.2, Math.min(2.2, deltaY * 0.014));
        scrollVelocity = Math.max(
          -2.2,
          Math.min(2.2, scrollVelocity + clampedDelta),
        );
        scrollTarget = Math.max(0, Math.min(1.5, currentY / heroHeight));
      };

      const renderFrame = (elapsed: number, dt: number) => {
        if (!renderer || !scene || !camera) return;

        // Exponential damping for weighty, jitter-free pointer & scroll response
        const safeDt = Math.min(dt, 0.1);
        const dampAlpha = 1 - Math.exp(-4.5 * safeDt);
        pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * dampAlpha;
        pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * dampAlpha;
        scrollCurrent += (scrollTarget - scrollCurrent) * dampAlpha;

        // Scroll-velocity gimbal torque with smooth exponential decay
        scrollVelocity *= Math.exp(-5.0 * safeDt);
        if (Math.abs(scrollVelocity) < 0.0001) {
          scrollVelocity = 0;
        }
        gimbalImpulseOffset += scrollVelocity * safeDt * 1.45;

        const scrollClamped = Math.min(scrollCurrent, 1);

        // Exploded blueprint scroll mechanics: subtle camera dolly + geometric separation
        camera.position.z = 7.6 - scrollClamped * 0.65;
        camera.position.y = 0.08 - scrollClamped * 0.24;
        camera.lookAt(0, 0, 0);

        cageLines.scale.setScalar(1 + scrollClamped * 0.14);
        haloGroup.scale.setScalar(1 + scrollClamped * 0.1);
        topCap.position.y = 1.04 + scrollClamped * 0.18;
        bottomCap.position.y = -1.04 - scrollClamped * 0.18;

        // Subtle continuous idle rotation on offset axes + damped gimbal torque
        coreGroup.rotation.y = elapsed * 0.24 + scrollCurrent * 0.85;
        coreGroup.rotation.x = Math.sin(elapsed * 0.18) * 0.22 + 0.22;

        gimbalGroup.rotation.y = -elapsed * 0.16 + gimbalImpulseOffset * 0.85;
        gimbalGroup.rotation.z = elapsed * 0.11 + gimbalImpulseOffset * 0.5;

        cageLines.rotation.y = -elapsed * 0.14 - scrollCurrent * 0.45;
        cageLines.rotation.x = 0.32 + elapsed * 0.09;
        cageLines.rotation.z = 0.14 + Math.cos(elapsed * 0.16) * 0.08;

        haloGroup.rotation.z = elapsed * 0.12 - gimbalImpulseOffset * 0.65;

        // Pointer parallax & gentle scroll-linked vertical drift
        sculptureGroup.rotation.y = pointerCurrent.x * 0.34;
        sculptureGroup.rotation.x = pointerCurrent.y * 0.24;

        rootGroup.position.x = baseX + pointerCurrent.x * 0.22;
        rootGroup.position.y =
          baseY - pointerCurrent.y * 0.16 + scrollCurrent * 0.65;

        // Keep shadow subtly grounded below the oscillating sculpture
        shadowPlane.position.y = -2.18 - scrollCurrent * 0.25;
        shadowMat.opacity = Math.max(0.08, 0.42 - scrollCurrent * 0.25);

        updateAccentInstances(elapsed);
        renderer.render(scene, camera);
      };

      // Theme synchronization helper — adapts obsidian/silver contrast cleanly for light and dark canvases
      const applyThemePalette = () => {
        const isDark = document.documentElement.classList.contains('dark');
        if (isDark) {
          coreMat.color.setHex(0x27272a);
          coreMat.roughness = 0.5;
          coreMat.metalness = 0.28;
          coreMat.envMapIntensity = 1.25;
          coreEdgesMat.color.setHex(0xa1a1aa);
          coreEdgesMat.opacity = 0.55;
          satinGraphiteMat.color.setHex(0xd4d4d8);
          satinGraphiteMat.roughness = 0.24;
          satinGraphiteMat.metalness = 0.72;
          brushedSilverMat.color.setHex(0xf4f4f5);
          cageMat.color.setHex(0x71717a);
          cageMat.opacity = 0.65;
          haloRingMat.color.setHex(0x52525b);
          tickMat.color.setHex(0xe4e4e7);
          dotMat.color.setHex(0x71717a);
          microRingMat.color.setHex(0xa1a1aa);
          hemiLight.intensity = 1.15;
          keyLight.intensity = 2.85;
          rimLight.intensity = 2.15;
          shadowPlane.visible = false;
        } else {
          coreMat.color.setHex(0x18181b);
          coreMat.roughness = 0.62;
          coreMat.metalness = 0.16;
          coreMat.envMapIntensity = 0.9;
          coreEdgesMat.color.setHex(0x52525b);
          coreEdgesMat.opacity = 0.45;
          satinGraphiteMat.color.setHex(0x27272a);
          satinGraphiteMat.roughness = 0.28;
          satinGraphiteMat.metalness = 0.62;
          brushedSilverMat.color.setHex(0xa1a1aa);
          cageMat.color.setHex(0xa1a1aa);
          cageMat.opacity = 0.78;
          haloRingMat.color.setHex(0xd4d4d8);
          tickMat.color.setHex(0x52525b);
          dotMat.color.setHex(0xd4d4d8);
          microRingMat.color.setHex(0xa1a1aa);
          hemiLight.intensity = 1.0;
          keyLight.intensity = 2.35;
          rimLight.intensity = 1.55;
          shadowPlane.visible = true;
        }
      };

      applyThemePalette();

      // Initial crisp static pose, followed by smooth opacity fade-in
      updateAccentInstances(0.6);
      renderFrame(0.6, 0.016);
      if (!prefersReducedMotion) {
        window.requestAnimationFrame(() => {
          if (!disposed) {
            domElement.style.opacity = '1';
          }
        });
      }

      container.dataset.webglStatus = prefersReducedMotion
        ? 'reduced-motion'
        : 'ready';
      container.dataset.rafState = 'paused';

      // Software-WebGL GPU-sync pacing helper
      const afterDraw = (cb: () => void) => {
        if (!renderer || disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync
              ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
              : gl.SIGNALED;
            if (state === gl.UNSIGNALED) {
              timeoutId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              timeoutId = window.setTimeout(cb, 80);
            }
          };
          timeoutId = window.setTimeout(poll, 5);
        } else {
          timeoutId = window.setTimeout(cb, 90);
        }
      };

      let lastTime = performance.now();
      let elapsedAccum = 0.6;

      const tick = () => {
        if (disposed || !isVisible || prefersReducedMotion) {
          isRunning = false;
          return;
        }
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;
        elapsedAccum += dt;

        renderFrame(elapsedAccum, dt);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      const startLoop = () => {
        if (disposed || prefersReducedMotion || isRunning || !isVisible) return;
        isRunning = true;
        container.dataset.rafState = 'running';
        lastTime = performance.now();
        if (isSoftwareGl) {
          timeoutId = window.setTimeout(tick, 60);
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      const stopLoop = () => {
        isRunning = false;
        container.dataset.rafState = 'paused';
        if (frameId) {
          window.cancelAnimationFrame(frameId);
          frameId = 0;
        }
        if (timeoutId) {
          window.clearTimeout(timeoutId);
          timeoutId = 0;
        }
      };

      // ResizeObserver for crisp responsive framing
      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry || disposed) return;
        const { width, height } = entry.contentRect;
        updateResponsiveLayout(width, height);
        if (prefersReducedMotion) {
          renderFrame(elapsedAccum, 0.016);
        }
      });
      resizeObserver.observe(container);

      // IntersectionObserver to pause animation loop off-screen
      const intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry || disposed) return;
          isVisible = entry.isIntersecting;
          if (isVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.02 },
      );
      intersectionObserver.observe(container);

      // Observe html.dark class toggles to re-tint sculpture immediately
      const themeObserver = new MutationObserver(() => {
        if (disposed) return;
        applyThemePalette();
        if (prefersReducedMotion || !isRunning) {
          renderFrame(elapsedAccum, 0.016);
        }
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
      });

      if (!prefersReducedMotion) {
        window.addEventListener('pointermove', handlePointerMove, {
          passive: true,
        });
        document.documentElement.addEventListener(
          'mouseleave',
          handlePointerReset,
          { passive: true },
        );
        window.addEventListener('blur', handlePointerReset, { passive: true });
        window.addEventListener('scroll', handleScroll, { passive: true });
        handleScroll();
        startLoop();
      }

      return () => {
        disposed = true;
        stopLoop();
        resizeObserver.disconnect();
        intersectionObserver.disconnect();
        themeObserver.disconnect();
        window.removeEventListener('pointermove', handlePointerMove);
        document.documentElement.removeEventListener(
          'mouseleave',
          handlePointerReset,
        );
        window.removeEventListener('blur', handlePointerReset);
        window.removeEventListener('scroll', handleScroll);

        for (const item of disposables) {
          item.dispose();
        }
        if (envRenderTarget) {
          envRenderTarget.dispose();
        }
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === mount) {
            mount.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      container.dataset.webglStatus = 'fallback';
      mount.innerHTML = '';
      return () => {
        disposed = true;
      };
    }
  }, []);

  return (
    <div
      ref={containerRef}
      data-testid="hero-webgl-container"
      data-webgl-status="initializing"
      className="relative w-full h-full overflow-hidden architectural-dot-grid"
    >
      {/* Subtle architectural coordinate hairlines visible in background & fallback */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-[#E4E4E7]/65 dark:bg-[#27272A]/70" />
        <div className="absolute inset-y-0 right-[26%] hidden lg:block w-px bg-[#E4E4E7]/65 dark:bg-[#27272A]/70" />
      </div>

      {/* Dedicated WebGL canvas mount — isolated from React DOM updates */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Monochrome mobile legibility veil so left-aligned hero typography stays crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#FAFAFA]/76 dark:bg-[#09090B]/74 md:bg-transparent md:dark:bg-transparent"
      />

      {/* Bottom edge dissolution veil so dot grid & floating particles transition cleanly */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#FAFAFA] via-[#FAFAFA]/60 to-transparent dark:from-[#09090B] dark:via-[#09090B]/60"
      />
    </div>
  );
}
