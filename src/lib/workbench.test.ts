import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canEjectDisk,
  canInsertDisk,
  canInspectCollectible,
  CRT_CANVAS_HEIGHT,
  CRT_CANVAS_WIDTH,
  cycleLightingMood,
  DEFAULT_AUTO_BOOT_DISK_ID,
  DISK_MANIFEST,
  getDiskById,
  getDisksByGroup,
  getWallFrameById,
  isBlockedGameplayKey,
  mapUvToCanvas,
  WALL_FRAME_MANIFEST,
} from '../components/hero-workbench/data/diskManifest';
import { getFaithChapterConfig } from '../components/hero-workbench/engine/disks/arcade/FaithHorrorGame';
import {
  findMazeNextStep,
  getGhostRoleTarget,
  getMazeSectorConfig,
  MAZE_COLS,
  MAZE_MAPS,
  MAZE_ROWS,
} from '../components/hero-workbench/engine/disks/arcade/MazeGame';
import {
  buildSnakeLevelConfig,
  isOppositeDirection,
} from '../components/hero-workbench/engine/disks/arcade/SnakeGame';
import {
  getSuperTonioStageConfig,
  SUPER_TONIO_MAX_JUMP_PX,
  SUPER_TONIO_TILE_SIZE,
} from '../components/hero-workbench/engine/disks/arcade/SuperTonioGame';
import { getSwarmWaveConfig } from '../components/hero-workbench/engine/disks/arcade/SwarmGame';
import { getTankStageConfig } from '../components/hero-workbench/engine/disks/arcade/TankGame';
import { getTRexDifficulty } from '../components/hero-workbench/engine/disks/arcade/TRexGame';
import { deductFefoBatch } from '../components/hero-workbench/engine/disks/portfolio/BloomHubPosMini';
import { IdleBiosApp } from '../components/hero-workbench/engine/disks/IdleBiosApp';
import {
  clampMobileOverviewYaw,
  computeMobileOverviewPose,
  DESKTOP_CAMERA_FOV,
  easeOutCubic,
  MOBILE_CAMERA_TRANSITION_SEC,
  MOBILE_CRT_FOCUS_FOV,
  MOBILE_OVERVIEW_FOV,
  MOBILE_YAW_MAX_DEG,
  MOBILE_YAW_MAX_RAD,
} from '../components/hero-workbench/scene/mobileCameraRig';
import {
  acquireResilientWebGLContext,
  clearWebGLSafeTier,
  computeWorkbenchFrameDecision,
  computeWorkbenchQualityProfile,
  isSoftwareRendererName,
  recordWebGLContextLoss,
  shouldUseSafeWebGLTier,
  type MinimalCanvasLike,
} from '../components/hero-workbench/scene/webglContext';
import { CERTIFICATES } from '../data/certificates';
import { PROFILE, SKILL_ITEMS, TOOL_ITEMS } from '../data/profile';
import { PROJECTS } from '../data/projects';
import {
  AVATAR_MAX_GAZE_X,
  AVATAR_MAX_GAZE_Y,
  AVATAR_MAX_TILT_DEG,
  AVATAR_WACKY_DURATION_MS,
  computeEyeGazeOffset,
  computeHeadTilt,
  getNextBlinkDelayMs,
} from './avatarRig';
import {
  createParticleField,
  getShapeWireframe,
  projectParticlePoint,
  type ParticleShape,
} from './particles';
import { getProjectBySlug } from './portfolio';
import {
  STUDIO_MONITOR_CHANNELS,
  resolveChannelProject,
} from './studioMonitor';
import {
  getRocketWrapperPresentation,
  ROCKET_ESTIMATED_TRIANGLES,
  ROCKET_IGNITION_MS,
  ROCKET_LAUNCH_MS,
  ROCKET_MAX_TRIANGLE_BUDGET,
  SHOW_SCROLL_THRESHOLD,
  transitionRocketState,
} from './rocketScroll';
import {
  AWAY_TAB_TITLES,
  CERTIFICATE_QUIPS,
  KONAMI_SEQUENCE,
  SKILL_QUIPS,
  advanceKonamiBuffer,
  clampVelocitySkew,
  getAwayTabTitle,
  getColophonStampQuip,
  getCopyEmailQuip,
} from './witty';

test('DISK_MANIFEST exposes 13 unique upright disks split into 6 work/WIP and 7 arcade builds with Super Tonio default', () => {
  assert.equal(DISK_MANIFEST.length, 13);
  assert.equal(getDisksByGroup('work').length, 6);
  assert.equal(getDisksByGroup('arcade').length, 7);
  assert.equal(DEFAULT_AUTO_BOOT_DISK_ID, 'super-tonio');

  const ids = new Set(DISK_MANIFEST.map((d) => d.id));
  assert.equal(ids.size, 13);

  for (const disk of DISK_MANIFEST) {
    assert.equal(
      disk.orientation,
      'upright',
      `${disk.id} must stand upright in its desk organizer`,
    );
  }

  // Every portfolio work disk drawerSlug must resolve to a real portfolio case study
  for (const disk of getDisksByGroup('work')) {
    assert.ok(disk.drawerSlug, `${disk.id} must define drawerSlug`);
    const resolved = getProjectBySlug(PROJECTS, disk.drawerSlug);
    assert.ok(resolved, `drawerSlug "${disk.drawerSlug}" must exist in PROJECTS`);
  }

  assert.equal(getDiskById('bloomhub-pos')?.fileName, 'BLOOMHUB_POS.DSK');
  assert.equal(getDiskById('super-tonio')?.fileName, 'SUPER_TONIO.DSK');
  assert.equal(getDiskById('faith-87')?.fileName, 'FAITH_87.DSK');
  assert.equal(getDiskById('t-rex')?.fileName, 'TREX.DSK');
  assert.equal(getDiskById('nonexistent'), null);
});

test('WALL_FRAME_MANIFEST maps all 3 editorial wall frames to real Design & Editorial projects', () => {
  assert.equal(WALL_FRAME_MANIFEST.length, 3);
  assert.equal(
    getWallFrameById('frame-influence')?.projectSlug,
    'school-magazine-editorial',
  );
  assert.equal(
    getWallFrameById('frame-slide-study')?.projectSlug,
    'figma-uiux-template-01',
  );
  assert.equal(
    getWallFrameById('frame-elyu-travels')?.projectSlug,
    'figma-uiux-template-03',
  );

  for (const frame of WALL_FRAME_MANIFEST) {
    const resolved = getProjectBySlug(PROJECTS, frame.projectSlug);
    assert.ok(
      resolved,
      `Wall frame "${frame.id}" slug "${frame.projectSlug}" must exist in PROJECTS`,
    );
  }
});

test('workbench state machine guards enforce strict IDLE/PLAYING/INSPECTING transitions', () => {
  assert.equal(canInsertDisk('IDLE'), true);
  assert.equal(canInsertDisk('INSERTING'), false);
  assert.equal(canInsertDisk('PLAYING'), false);
  assert.equal(canInsertDisk('EJECTING'), false);
  assert.equal(canInsertDisk('INSPECTING'), false);

  assert.equal(canEjectDisk('PLAYING'), true);
  assert.equal(canEjectDisk('IDLE'), false);
  assert.equal(canEjectDisk('INSERTING'), false);
  assert.equal(canEjectDisk('EJECTING'), false);
  assert.equal(canEjectDisk('INSPECTING'), false);

  assert.equal(canInspectCollectible('IDLE'), true);
  assert.equal(canInspectCollectible('INSPECTING'), false);
  assert.equal(canInspectCollectible('PLAYING'), false);
  assert.equal(canInspectCollectible('INSERTING'), false);
  assert.equal(canInspectCollectible('EJECTING'), false);
});

test('cycleLightingMood steps cleanly through bright -> warm -> off -> bright', () => {
  assert.equal(cycleLightingMood('bright'), 'warm');
  assert.equal(cycleLightingMood('warm'), 'off');
  assert.equal(cycleLightingMood('off'), 'bright');
});

test('mapUvToCanvas maps Three.js bottom-left UVs to 640x480 top-left pixels with clamping', () => {
  assert.deepEqual(mapUvToCanvas(0, 1), { x: 0, y: 0 });
  assert.deepEqual(mapUvToCanvas(1, 0), {
    x: CRT_CANVAS_WIDTH,
    y: CRT_CANVAS_HEIGHT,
  });
  assert.deepEqual(mapUvToCanvas(0.5, 0.5), {
    x: CRT_CANVAS_WIDTH / 2,
    y: CRT_CANVAS_HEIGHT / 2,
  });
  assert.deepEqual(mapUvToCanvas(-0.5, 1.5), { x: 0, y: 0 });
  assert.deepEqual(mapUvToCanvas(1.8, -0.4), {
    x: CRT_CANVAS_WIDTH,
    y: CRT_CANVAS_HEIGHT,
  });
});

test('isBlockedGameplayKey prevents native scroll only for gameplay keys', () => {
  assert.equal(isBlockedGameplayKey('ArrowUp'), true);
  assert.equal(isBlockedGameplayKey('ArrowDown'), true);
  assert.equal(isBlockedGameplayKey('ArrowLeft'), true);
  assert.equal(isBlockedGameplayKey('ArrowRight'), true);
  assert.equal(isBlockedGameplayKey('Space'), true);
  assert.equal(isBlockedGameplayKey('KeyP'), false);
  assert.equal(isBlockedGameplayKey('Escape'), false);
  assert.equal(isBlockedGameplayKey('KeyW'), false);
});

test('SnakeGame exposes 5 progressive named arenas, Level 6+ loop speed-up, and opposite-turn guard', () => {
  const l1 = buildSnakeLevelConfig(1);
  const l5 = buildSnakeLevelConfig(5);
  const l6 = buildSnakeLevelConfig(6);

  assert.equal(l1.name, 'OPEN FIELD');
  assert.equal(l1.walls.length, 0);
  assert.equal(l1.wrapEdges, true);

  assert.equal(l5.name, 'THE VAULT');
  assert.ok(l5.walls.length > 0);
  assert.equal(l5.wrapEdges, false);
  assert.ok(l5.tickMs < l1.tickMs);
  assert.equal(l6.name, 'OPEN FIELD');
  assert.ok(l6.tickMs < l1.tickMs);

  assert.equal(isOppositeDirection({ x: 1, y: 0 }, { x: -1, y: 0 }), true);
  assert.equal(isOppositeDirection({ x: 0, y: 1 }, { x: 0, y: -1 }), true);
  assert.equal(isOppositeDirection({ x: 1, y: 0 }, { x: 0, y: 1 }), false);
});

test('SwarmGame configures 5 progressive waves including Level 4 Challenging Stage', () => {
  const w1 = getSwarmWaveConfig(1);
  const w4 = getSwarmWaveConfig(4);
  const w5 = getSwarmWaveConfig(5);
  const w6 = getSwarmWaveConfig(6);

  assert.equal(w1.isChallenging, false);
  assert.equal(w4.isChallenging, true);
  assert.equal(w4.name, 'CHALLENGING STAGE');
  assert.ok(w5.maxDivers > w1.maxDivers);
  assert.ok(w5.fireInterval < w1.fireInterval);
  assert.ok(w6.speedMult > w1.speedMult);
});

test('MazeGame configures 5 balanced sectors where player clearly outpaces ghosts', () => {
  const s1 = getMazeSectorConfig(1);
  const s5 = getMazeSectorConfig(5);

  assert.equal(s1.layoutIndex, 0);
  assert.ok(s1.playerSpeed > s1.ghostSpeed * 1.5);
  assert.ok(s1.powerDuration >= 8);
  assert.ok(s5.ghostSpeed > s1.ghostSpeed);
  assert.ok(s5.playerSpeed > s5.ghostSpeed);
  assert.ok(s5.powerDuration < s1.powerDuration);
});

test('TankGame exposes 5 handcrafted Battle City stages with escalating armor rosters', () => {
  const st1 = getTankStageConfig(1);
  const st5 = getTankStageConfig(5);

  assert.equal(st1.name, 'OUTPOST');
  assert.equal(st5.name, 'IRON CITADEL');
  assert.ok(st5.quota > st1.quota);
  assert.ok(st5.enemyPool.includes('heavy'));
  assert.equal(st5.map.length, 11);
});

test('BloomHubPosMini deductFefoBatch deducts earliest-expiring stock first and guards zero stock', () => {
  const initial = [
    { code: 'B-LATER', qty: 2, expiresDays: 5 },
    { code: 'B-SOON', qty: 1, expiresDays: 1 },
  ];

  const first = deductFefoBatch(initial);
  assert.equal(first.deducted, true);
  assert.equal(first.batchCode, 'B-SOON');
  assert.equal(
    first.batches.find((b) => b.code === 'B-SOON')?.qty,
    0,
  );

  const second = deductFefoBatch(first.batches);
  assert.equal(second.deducted, true);
  assert.equal(second.batchCode, 'B-LATER');

  const third = deductFefoBatch(second.batches);
  assert.equal(third.deducted, true);

  const empty = deductFefoBatch(third.batches);
  assert.equal(empty.deducted, false);
  assert.equal(empty.batchCode, null);
});

test('SuperTonioGame exposes 3 playable stages where jump clears all pipes and floating brick tiers', () => {
  const s1 = getSuperTonioStageConfig(1);
  const s2 = getSuperTonioStageConfig(2);
  const s3 = getSuperTonioStageConfig(3);
  const s4 = getSuperTonioStageConfig(4);

  assert.equal(s1.name, '1-1 STUDIO HILLS');
  assert.equal(s2.name, '1-2 ROOFTOP RUN');
  assert.equal(s3.name, '1-3 CAFFEINE CASTLE');
  assert.ok(s3.enemySpeed > s1.enemySpeed);
  assert.equal(s4.name, '1-1 STUDIO HILLS +1');
  assert.ok(s4.enemySpeed > s1.enemySpeed);
  assert.equal(s1.map.length, 13);

  // Max jump height must comfortably clear 2-tile pipes (64px) and reach 3-tile ledges (96px)
  assert.ok(SUPER_TONIO_MAX_JUMP_PX > SUPER_TONIO_TILE_SIZE * 3.5);

  // Verify no stage has a pipe rising above row 9 (2 tiles above row-11 ground)
  for (const stage of [s1, s2, s3]) {
    for (let r = 0; r < 9; r++) {
      assert.equal(
        stage.map[r].includes('P') || stage.map[r].includes('p'),
        false,
        `${stage.name} row ${r} must not contain unreachable tall pipes`,
      );
    }
  }
});

test('TRexGame scales speed, unlocks pterodactyls at 250, and toggles night mode at 700', () => {
  const early = getTRexDifficulty(0);
  const mid = getTRexDifficulty(300);
  const night = getTRexDifficulty(750);
  const dayAgain = getTRexDifficulty(1000);

  assert.equal(early.allowPterodactyl, false);
  assert.equal(early.isNight, false);
  assert.equal(mid.allowPterodactyl, true);
  assert.ok(mid.speed > early.speed);
  assert.ok(mid.spawnMinGap < early.spawnMinGap);
  assert.equal(night.isNight, true);
  assert.equal(dayAgain.isNight, false);
});

test('FaithHorrorGame exposes 3 nocturnal chapters and escalates speed on loop', () => {
  const c1 = getFaithChapterConfig(1);
  const c2 = getFaithChapterConfig(2);
  const c3 = getFaithChapterConfig(3);
  const c4 = getFaithChapterConfig(4);

  assert.equal(c1.name, 'CH. I — DARK WOODS');
  assert.equal(c1.isBoss, false);
  assert.equal(c2.name, 'CH. II — THE CHAPEL');
  assert.equal(c2.enemyCount, 4);
  assert.equal(c3.name, 'CH. III — THE UNSPEAKABLE');
  assert.equal(c3.isBoss, true);
  assert.ok(c4.enemySpeed > c1.enemySpeed);
});

test('createParticleField builds a balanced deterministic field of Cross, Circle, Triangle, and Square 3D shapes', () => {
  const fieldA = createParticleField(36, 202604);
  const fieldB = createParticleField(36, 202604);

  assert.equal(fieldA.length, 36);
  assert.deepEqual(fieldA, fieldB);

  const counts: Record<ParticleShape, number> = {
    cross: 0,
    circle: 0,
    triangle: 0,
    square: 0,
  };

  for (const p of fieldA) {
    counts[p.shape] += 1;
    assert.ok(p.depth > 0.3 && p.depth < 2.0);
    assert.ok(p.size >= 10);
  }

  assert.equal(counts.cross, 9);
  assert.equal(counts.circle, 9);
  assert.equal(counts.triangle, 9);
  assert.equal(counts.square, 9);

  for (const shape of ['cross', 'circle', 'triangle', 'square'] as const) {
    const wf = getShapeWireframe(shape);
    assert.ok(wf.vertices.length >= 6);
    assert.ok(wf.frontEdges.length >= 2);
    assert.ok(wf.depthEdges.length >= 4);
    for (const [a, b] of [...wf.frontEdges, ...wf.depthEdges]) {
      assert.ok(a >= 0 && a < wf.vertices.length);
      assert.ok(b >= 0 && b < wf.vertices.length);
    }
  }
});

test('projectParticlePoint projects 3D coordinates deterministically with accurate perspective foreshortening', () => {
  const near = projectParticlePoint(
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: 500 },
    { x: 0, y: 0, z: 0 },
    20,
    1200,
    800,
    600,
  );
  const far = projectParticlePoint(
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1000 },
    { x: 0, y: 0, z: 0 },
    20,
    1200,
    800,
    600,
  );

  assert.ok(near.scale > far.scale);
  assert.ok(near.x > far.x);
  assert.equal(near.y, 400);
  assert.equal(far.y, 400);
});

test('advanceKonamiBuffer matches exact sequence, overlapping prefixes, and resets on mismatch', () => {
  let buf: string[] = [];
  let matched = false;

  for (let i = 0; i < KONAMI_SEQUENCE.length; i++) {
    const res = advanceKonamiBuffer(buf, KONAMI_SEQUENCE[i]);
    buf = res.nextBuffer;
    matched = res.matched;
    if (i < KONAMI_SEQUENCE.length - 1) {
      assert.equal(matched, false);
    }
  }
  assert.equal(matched, true);
  assert.deepEqual(buf, []);

  // Overlapping leading ArrowUp (↑ ↑ ↑ ↓ ...) must preserve valid prefix
  let overlapBuf: string[] = [];
  const withExtraUp = ['ArrowUp', ...KONAMI_SEQUENCE];
  let overlapMatched = false;
  for (const code of withExtraUp) {
    const res = advanceKonamiBuffer(overlapBuf, code);
    overlapBuf = res.nextBuffer;
    overlapMatched = res.matched;
  }
  assert.equal(overlapMatched, true);

  // Wrong key resets cleanly
  const broken = advanceKonamiBuffer(['ArrowUp', 'ArrowUp'], 'KeyZ');
  assert.equal(broken.matched, false);
  assert.deepEqual(broken.nextBuffer, []);
});

test('clampVelocitySkew bounds fast scroll velocities symmetrically and guards non-finite inputs', () => {
  assert.equal(clampVelocitySkew(0), 0);
  assert.equal(clampVelocitySkew(Number.NaN), 0);
  assert.equal(clampVelocitySkew(Number.POSITIVE_INFINITY), 0);
  assert.equal(clampVelocitySkew(10000, 2.1), 2.1);
  assert.equal(clampVelocitySkew(-10000, 2.1), -2.1);
  assert.ok(clampVelocitySkew(500, 2.1) > 0 && clampVelocitySkew(500, 2.1) < 2.1);
  assert.equal(clampVelocitySkew(500, 2.1), -clampVelocitySkew(-500, 2.1));
});

test('witty quips cover every skill, every DICT certificate, dynamic tab rotation, copy escalation, and colophon stamps', () => {
  // Complete 12/12 skill (including Supabase) + 6/6 tool (including Vercel & Hostinger) quip coverage
  assert.equal(SKILL_ITEMS.length, 12);
  const supabaseSkill = SKILL_ITEMS.find((s) => s.id === 'supabase');
  assert.ok(supabaseSkill, 'Supabase must be registered in SKILL_ITEMS');
  assert.equal(supabaseSkill.category, 'stack');
  for (const skill of SKILL_ITEMS) {
    assert.ok(
      SKILL_QUIPS[skill.id] && SKILL_QUIPS[skill.id].length > 4,
      `Missing cheeky quip for skill "${skill.id}"`,
    );
  }
  assert.equal(TOOL_ITEMS.length, 6);
  assert.ok(
    TOOL_ITEMS.some((t) => t.id === 'tool-vercel'),
    'Vercel must be registered in TOOL_ITEMS',
  );
  assert.ok(
    TOOL_ITEMS.some((t) => t.id === 'tool-hostinger'),
    'Hostinger must be registered in TOOL_ITEMS',
  );
  for (const tool of TOOL_ITEMS) {
    assert.ok(
      SKILL_QUIPS[tool.id] && SKILL_QUIPS[tool.id].length > 4,
      `Missing cheeky quip for tool "${tool.id}"`,
    );
  }

  // Complete 3/3 certificate quip coverage
  for (const cert of CERTIFICATES) {
    assert.ok(
      CERTIFICATE_QUIPS[cert.id] && CERTIFICATE_QUIPS[cert.id].length > 4,
      `Missing cheeky quip for certificate "${cert.id}"`,
    );
  }

  // Dynamic away tab title cycles deterministically
  assert.equal(getAwayTabTitle(0), AWAY_TAB_TITLES[0]);
  assert.equal(
    getAwayTabTitle(AWAY_TAB_TITLES.length),
    AWAY_TAB_TITLES[0],
  );

  // Copy email quips escalate and clamp gracefully
  assert.equal(getCopyEmailQuip(0), 'Copy Email');
  assert.notEqual(getCopyEmailQuip(1), getCopyEmailQuip(2));
  assert.equal(getCopyEmailQuip(99), getCopyEmailQuip(50));

  // Colophon stamp milestones
  assert.equal(getColophonStampQuip(0), null);
  assert.equal(getColophonStampQuip(1)?.milestone, false);
  assert.equal(getColophonStampQuip(5)?.milestone, true);
  assert.equal(getColophonStampQuip(12)?.milestone, true);
});

test('MazeGame maps keep the ghost-house exit open and BFS routes every ghost out to hunt the player', () => {
  for (let m = 0; m < MAZE_MAPS.length; m++) {
    const grid = MAZE_MAPS[m].map((row) => row.split(''));
    assert.equal(grid.length, MAZE_ROWS);
    for (const row of grid) {
      assert.equal(row.length, MAZE_COLS);
    }

    // Ghost door (9,6) and hallway right above (9,5) must be passable in every sector
    assert.notEqual(grid[6][9], '#', `Map ${m} ghost door (9,6) must be open`);
    assert.notEqual(grid[5][9], '#', `Map ${m} exit hallway (9,5) must be open`);

    // Simulate each pen ghost stepping out until it exits row <= 5 and approaches player (9, 11)
    for (const startCol of [8, 9, 10]) {
      let col = startCol;
      let row = 7;
      let dirX = 0;
      let dirY = -1;
      let exited = false;
      let reachedPlayer = false;

      for (let step = 0; step < 36; step++) {
        const next = findMazeNextStep(grid, col, row, dirX, dirY, 9, 11, false);
        assert.ok(
          next.dx !== 0 || next.dy !== 0,
          `Map ${m} ghost from (${startCol},7) stalled at (${col},${row})`,
        );
        dirX = next.dx;
        dirY = next.dy;
        col = ((col + dirX) % MAZE_COLS + MAZE_COLS) % MAZE_COLS;
        row += dirY;
        assert.notEqual(grid[row][col], '#', `Map ${m} ghost stepped into wall at (${col},${row})`);
        if (row <= 5) exited = true;
        if (col === 9 && row === 11) {
          reachedPlayer = true;
          break;
        }
      }

      assert.equal(exited, true, `Map ${m} ghost from (${startCol},7) must exit ghost house`);
      assert.equal(reachedPlayer, true, `Map ${m} ghost from (${startCol},7) must reach player at (9,11)`);
    }
  }
});

test('getGhostRoleTarget differentiates Chaser, Ambusher, Flanker, and Shy pursuit roles', () => {
  const base = {
    ghostX: 9,
    ghostY: 5,
    playerX: 9,
    playerY: 11,
    playerDirX: 1,
    playerDirY: 0,
    chaserX: 7,
    chaserY: 11,
    scatterX: 1,
    scatterY: 13,
    isChasePhase: true,
  };

  assert.deepEqual(getGhostRoleTarget({ ...base, role: 'chaser' }), { tx: 9, ty: 11 });
  assert.deepEqual(getGhostRoleTarget({ ...base, role: 'ambusher' }), { tx: 12, ty: 11 });
  assert.deepEqual(getGhostRoleTarget({ ...base, role: 'flanker' }), { tx: 15, ty: 11 });

  // Shy chases when far (> 4.5 tiles) and peels back to scatter corner when close (<= 4.5 tiles)
  assert.deepEqual(getGhostRoleTarget({ ...base, role: 'shy', ghostX: 9, ghostY: 3 }), {
    tx: 9,
    ty: 11,
  });
  assert.deepEqual(getGhostRoleTarget({ ...base, role: 'shy', ghostX: 9, ghostY: 9 }), {
    tx: 1,
    ty: 13,
  });

  // Scatter phase sends roles to their scatter corner
  assert.deepEqual(
    getGhostRoleTarget({ ...base, role: 'chaser', isChasePhase: false }),
    { tx: 1, ty: 13 },
  );
});

test('avatarRig clamps eye gaze & head tilt cleanly, enforces 750ms wacky duration, and references both no-eyes portraits', () => {
  assert.equal(AVATAR_WACKY_DURATION_MS, 750);
  assert.ok(PROFILE.portraitNoEyesSrc.includes('anton3dnoeyes'));
  assert.ok(PROFILE.portraitWackyNoEyesSrc.includes('anton3dwackynoeyes'));

  // Centered cursor produces zero gaze offset
  assert.deepEqual(computeEyeGazeOffset(200, 200, 200, 200), { dx: 0, dy: 0 });
  // Far cursor clamps smoothly within eye socket bounds
  const farRight = computeEyeGazeOffset(5000, 200, 200, 200);
  assert.ok(farRight.dx > 0 && farRight.dx <= AVATAR_MAX_GAZE_X);
  assert.equal(farRight.dy, 0);
  const farDown = computeEyeGazeOffset(200, 5000, 200, 200);
  assert.ok(farDown.dy > 0 && farDown.dy <= AVATAR_MAX_GAZE_Y);
  assert.deepEqual(computeEyeGazeOffset(Number.NaN, 0, 0, 0), { dx: 0, dy: 0 });

  // Head tilt clamps cleanly within ±AVATAR_MAX_TILT_DEG
  const tilt = computeHeadTilt(2, -2);
  assert.equal(tilt.rotateY, AVATAR_MAX_TILT_DEG);
  assert.equal(tilt.rotateX, AVATAR_MAX_TILT_DEG);
  assert.deepEqual(computeHeadTilt(0, 0), { rotateX: 0, rotateY: 0 });

  // Natural blink delay bounds
  assert.ok(getNextBlinkDelayMs(0) >= 3000);
  assert.ok(getNextBlinkDelayMs(0.99) <= 6500);
});

function createMockWebGLContext(rendererName: string, lost = false) {
  return {
    RENDERER: 0x1f01,
    isContextLost: () => lost,
    getExtension: (name: string) =>
      name === 'WEBGL_debug_renderer_info'
        ? { UNMASKED_RENDERER_WEBGL: 0x9246 }
        : null,
    getParameter: (param: number) =>
      param === 0x9246 || param === 0x1f01 ? rendererName : '',
  } as unknown as WebGLRenderingContext;
}

test('acquireResilientWebGLContext progressively falls back across WebGL2 AA, WebGL2 low-power, and WebGL1 without failing on caveats', () => {
  // 1. Hardware WebGL2 AA succeeds on first try with failIfMajorPerformanceCaveat: false
  const hwCalls: Array<{ id: string; opts?: WebGLContextAttributes }> = [];
  const hwCanvas: MinimalCanvasLike = {
    getContext(id, opts) {
      hwCalls.push({ id, opts });
      return createMockWebGLContext('ANGLE (Apple, Apple M2, OpenGL 4.1)');
    },
  };
  const hw = acquireResilientWebGLContext(hwCanvas);
  assert.ok(hw);
  assert.equal(hw.tier, 'webgl2-aa');
  assert.equal(hw.isWebGL2, true);
  assert.equal(hw.antialias, true);
  assert.equal(hw.isSoftwareGl, false);
  assert.equal(hw.powerPreference, 'default');
  assert.equal(hwCalls[0]?.opts?.failIfMajorPerformanceCaveat, false);

  // 2. When WebGL2 AA throws or fails, falls back cleanly to WebGL2 low-power
  let attempt = 0;
  const fallbackCanvas: MinimalCanvasLike = {
    getContext(id, opts) {
      attempt += 1;
      if (id === 'webgl2' && opts?.antialias === true) {
        throw new Error('MSAA unavailable');
      }
      if (id === 'webgl2' && opts?.antialias === false) {
        return createMockWebGLContext('Intel Iris Xe Graphics');
      }
      return null;
    },
  };
  const lowPower = acquireResilientWebGLContext(fallbackCanvas);
  assert.ok(lowPower);
  assert.equal(attempt, 2);
  assert.equal(lowPower.tier, 'webgl2-lite');
  assert.equal(lowPower.antialias, false);
  assert.equal(lowPower.powerPreference, 'low-power');

  // 3. When WebGL2 is unavailable or lost, falls back to WebGL1 and flags software GL accurately
  const webgl1Canvas: MinimalCanvasLike = {
    getContext(id) {
      if (id === 'webgl2') {
        return createMockWebGLContext('Lost GPU', true);
      }
      if (id === 'webgl') {
        return createMockWebGLContext('Google SwiftShader');
      }
      return null;
    },
  };
  const sw = acquireResilientWebGLContext(webgl1Canvas);
  assert.ok(sw);
  assert.equal(sw.tier, 'webgl1-lite');
  assert.equal(sw.isWebGL2, false);
  assert.equal(sw.isSoftwareGl, true);
  assert.equal(sw.antialias, false);

  // 4. Returns null cleanly when all contexts fail
  const deadCanvas: MinimalCanvasLike = {
    getContext() {
      return null;
    },
  };
  assert.equal(acquireResilientWebGLContext(deadCanvas), null);

  // 5. Software renderer regex catches common CPU drivers without false positives
  assert.equal(isSoftwareRendererName('Google SwiftShader'), true);
  assert.equal(isSoftwareRendererName('llvmpipe (LLVM 15.0.7, 256 bits)'), true);
  assert.equal(isSoftwareRendererName('Microsoft Basic Render Driver'), true);
  assert.equal(isSoftwareRendererName('NVIDIA GeForce RTX 4060'), false);
});

test('computeWorkbenchQualityProfile and computeWorkbenchFrameDecision scale GPU load cleanly per hardware tier', () => {
  const desktop = computeWorkbenchQualityProfile({
    isSoftwareGl: false,
    isWebGL2: true,
    mobileMode: false,
    devicePixelRatio: 2,
    hardwareConcurrency: 8,
  });
  assert.equal(desktop.dprCap, 2.0);
  assert.equal(desktop.enableShadows, true);
  assert.equal(desktop.shadowMapSize, 2048);
  assert.equal(desktop.useEnvironmentMap, true);
  assert.equal(desktop.idleTargetFps, 0);
  assert.equal(desktop.maxAnisotropy, 16);
  assert.equal(desktop.crtSupersampleScale, 1.6);
  assert.equal(desktop.activeSoftwareCooldownMs, 0);

  // Quad-core desktop hardware WebGL2 retains studio 2x DPR, 16x anisotropy, baked 2048 shadows & PBR reflections
  const quadCore = computeWorkbenchQualityProfile({
    isSoftwareGl: false,
    isWebGL2: true,
    mobileMode: false,
    devicePixelRatio: 2,
    hardwareConcurrency: 4,
  });
  assert.equal(quadCore.dprCap, 2.0);
  assert.equal(quadCore.enableShadows, true);
  assert.equal(quadCore.shadowMapSize, 2048);
  assert.equal(quadCore.useEnvironmentMap, true);
  assert.equal(quadCore.idleTargetFps, 0);
  assert.equal(quadCore.maxAnisotropy, 16);
  assert.equal(quadCore.crtSupersampleScale, 1.6);

  // Non-sticky safe-tier session counter: single transient loss does NOT disable MSAA; 2+ losses activate safe tier
  const memStore = new Map<string, string>();
  const mockSessionStorage = {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
  };
  assert.equal(shouldUseSafeWebGLTier(mockSessionStorage), false);
  assert.equal(recordWebGLContextLoss(mockSessionStorage), 1);
  assert.equal(shouldUseSafeWebGLTier(mockSessionStorage), false);
  assert.equal(recordWebGLContextLoss(mockSessionStorage), 2);
  assert.equal(shouldUseSafeWebGLTier(mockSessionStorage), true);
  clearWebGLSafeTier(mockSessionStorage);
  assert.equal(shouldUseSafeWebGLTier(mockSessionStorage), false);

  // WebGL1 fallback stays conservative (1x DPR, 1x CRT, no shadows) to protect NPOT compatibility
  const webgl1 = computeWorkbenchQualityProfile({
    isSoftwareGl: false,
    isWebGL2: false,
    mobileMode: false,
    devicePixelRatio: 2,
    hardwareConcurrency: 8,
  });
  assert.equal(webgl1.dprCap, 1);
  assert.equal(webgl1.enableShadows, false);
  assert.equal(webgl1.maxAnisotropy, 1);
  assert.equal(webgl1.crtSupersampleScale, 1);

  // Safe-tier (post WebGL context loss) disables shadows, PMREM, and damping at 1x DPR
  const safeTier = computeWorkbenchQualityProfile({
    isSoftwareGl: false,
    isWebGL2: true,
    mobileMode: false,
    devicePixelRatio: 2,
    hardwareConcurrency: 12,
    safeTier: true,
  });
  assert.equal(safeTier.dprCap, 1);
  assert.equal(safeTier.enableShadows, false);
  assert.equal(safeTier.useEnvironmentMap, false);
  assert.equal(safeTier.enableDamping, false);
  assert.equal(safeTier.idleTargetFps, 0);
  assert.equal(safeTier.maxAnisotropy, 1);
  assert.equal(safeTier.crtSupersampleScale, 1);

  // preferLowPower skips MSAA (webgl2-aa) cleanly on context acquisition
  const lowPowerCalls: Array<{ id: string; opts?: WebGLContextAttributes }> = [];
  const lowPowerCanvas: MinimalCanvasLike = {
    getContext(id, opts) {
      lowPowerCalls.push({ id, opts });
      return createMockWebGLContext('Intel UHD Graphics');
    },
  };
  const safeAcquired = acquireResilientWebGLContext(lowPowerCanvas, {
    preferLowPower: true,
  });
  assert.ok(safeAcquired);
  assert.equal(safeAcquired.tier, 'webgl2-lite');
  assert.equal(safeAcquired.antialias, false);
  assert.equal(lowPowerCalls[0]?.opts?.antialias, false);

  const mobile = computeWorkbenchQualityProfile({
    isSoftwareGl: false,
    isWebGL2: true,
    mobileMode: true,
    devicePixelRatio: 3,
    hardwareConcurrency: 6,
  });
  assert.equal(mobile.dprCap, 1.5);
  assert.equal(mobile.enableShadows, false);
  assert.equal(mobile.useEnvironmentMap, false);
  assert.equal(mobile.idleTargetFps, 0);
  assert.equal(mobile.maxAnisotropy, 8);
  assert.equal(mobile.crtSupersampleScale, 1);

  const software = computeWorkbenchQualityProfile({
    isSoftwareGl: true,
    isWebGL2: true,
    mobileMode: false,
    devicePixelRatio: 2,
    hardwareConcurrency: 8,
  });
  assert.equal(software.dprCap, 1);
  assert.equal(software.enableShadows, false);
  assert.equal(software.useEnvironmentMap, false);
  assert.equal(software.enableDamping, false);
  assert.equal(software.idleTargetFps, 0);
  assert.equal(software.maxAnisotropy, 1);
  assert.equal(software.crtSupersampleScale, 1);
  assert.equal(software.activeSoftwareCooldownMs, 80);

  // Frame pacing decisions: active during interaction/gameplay, strict on-demand when settled IDLE
  assert.equal(
    computeWorkbenchFrameDecision({
      mode: 'PLAYING',
      isSoftwareGl: false,
      prefersReducedMotion: false,
      hasActiveTransition: false,
      interactionAwake: false,
      crtDirty: false,
    }),
    'active',
  );
  assert.equal(
    computeWorkbenchFrameDecision({
      mode: 'IDLE',
      isSoftwareGl: false,
      prefersReducedMotion: false,
      hasActiveTransition: false,
      interactionAwake: true,
      crtDirty: false,
    }),
    'active',
  );
  assert.equal(
    computeWorkbenchFrameDecision({
      mode: 'IDLE',
      isSoftwareGl: false,
      prefersReducedMotion: false,
      hasActiveTransition: false,
      interactionAwake: false,
      crtDirty: false,
    }),
    'on-demand',
  );
  assert.equal(
    computeWorkbenchFrameDecision({
      mode: 'IDLE',
      isSoftwareGl: true,
      prefersReducedMotion: false,
      hasActiveTransition: false,
      interactionAwake: false,
      crtDirty: false,
    }),
    'on-demand',
  );
  assert.equal(
    computeWorkbenchFrameDecision({
      mode: 'IDLE',
      isSoftwareGl: false,
      prefersReducedMotion: true,
      hasActiveTransition: false,
      interactionAwake: false,
      crtDirty: false,
    }),
    'on-demand',
  );
});

test('IdleBiosApp caps idle CRT uploads to 2Hz and toggles winter render signature cleanly', () => {
  const bios = new IdleBiosApp();
  bios.setChristmasOverride(false);
  assert.equal(bios.targetFps, 2);

  const initialSig = bios.getRenderSignature();
  bios.update(0.05);
  assert.equal(bios.getRenderSignature(), initialSig);

  // Pushing a status line must immediately invalidate the signature
  bios.pushStatusLine('DISK EJECTED.');
  const afterPushSig = bios.getRenderSignature();
  assert.notEqual(afterPushSig, initialSig);

  // Advancing past the cursor blink threshold invalidates the signature
  bios.update(0.5);
  const afterBlinkSig = bios.getRenderSignature();
  assert.notEqual(afterBlinkSig, afterPushSig);

  // Enabling winter mode invalidates signature with winter token at 2Hz cadence
  bios.setChristmasOverride(true);
  const winterSig = bios.getRenderSignature();
  assert.ok(winterSig.includes('|winter:'));
  assert.notEqual(winterSig, afterBlinkSig);
});

test('mobileCameraRig frames full studio desk at FOV 48°, clamps ±28° yaw, and eases over 550ms', () => {
  assert.equal(DESKTOP_CAMERA_FOV, 36);
  assert.equal(MOBILE_OVERVIEW_FOV, 48);
  assert.equal(MOBILE_CRT_FOCUS_FOV, 36);
  assert.equal(MOBILE_YAW_MAX_DEG, 28);
  assert.equal(MOBILE_CAMERA_TRANSITION_SEC, 0.55);

  // Yaw clamping strictly enforces ±28°
  assert.equal(clampMobileOverviewYaw(0), 0);
  assert.equal(clampMobileOverviewYaw(Number.NaN), 0);
  assert.equal(clampMobileOverviewYaw(Math.PI), MOBILE_YAW_MAX_RAD);
  assert.equal(clampMobileOverviewYaw(-Math.PI), -MOBILE_YAW_MAX_RAD);

  // Cubic ease-out boundaries and monotonic progress
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.8 && easeOutCubic(0.5) < 0.95);

  // Portrait aspect pulls back further than landscape mobile so full desk stays framed
  const portrait = computeMobileOverviewPose(0.85, 0);
  const landscape = computeMobileOverviewPose(1.55, 0);
  assert.equal(portrait.fov, MOBILE_OVERVIEW_FOV);
  assert.ok(portrait.position.z > landscape.position.z);

  // Positive/negative horizontal orbit yaw swings camera symmetrically along X
  const yawRight = computeMobileOverviewPose(0.95, MOBILE_YAW_MAX_RAD);
  const yawLeft = computeMobileOverviewPose(0.95, -MOBILE_YAW_MAX_RAD);
  assert.ok(yawRight.position.x > portrait.position.x);
  assert.ok(yawLeft.position.x < portrait.position.x);
  assert.ok(Math.abs(yawRight.position.z - yawLeft.position.z) < 1e-6);
});

test('IdleBiosApp keeps mobile-overview on idle AV screen and switches to paged BIOS menu only in mobile-crt-focus', () => {
  const bios = new IdleBiosApp({ mobileMode: true, mobileMenuActive: false });
  bios.setChristmasOverride(false);

  // Default mobile-overview shows standby AV screen (not interactive directory menu)
  assert.equal(bios.isMobileMenuActive(), false);
  const overviewSig = bios.getRenderSignature();
  assert.ok(overviewSig.startsWith('mob-idle|'));

  // Tapping CRT zooms into mobile-crt-focus -> activates paged [WORK 04] / [ARCADE 07] menu
  assert.equal(bios.setMobileMenuActive(true), true);
  assert.equal(bios.isMobileMenuActive(), true);
  const focusSig = bios.getRenderSignature();
  assert.ok(focusSig.startsWith('mob|'));
  assert.notEqual(focusSig, overviewSig);

  // Clicking [← Desk] zooms back out -> restores idle AV screen
  assert.equal(bios.setMobileMenuActive(false), true);
  assert.equal(bios.isMobileMenuActive(), false);
  assert.ok(bios.getRenderSignature().startsWith('mob-idle|'));
});

test('rocketScroll 5-state lifecycle prevents post-launch falling silhouette and respects reduced motion', () => {
  assert.equal(ROCKET_IGNITION_MS > 0, true);
  assert.equal(ROCKET_LAUNCH_MS > ROCKET_IGNITION_MS, true);
  assert.equal(ROCKET_ESTIMATED_TRIANGLES < ROCKET_MAX_TRIANGLE_BUDGET, true);

  // hidden -> visible past scroll threshold; modal hides cleanly
  let state = transitionRocketState(
    'hidden',
    { type: 'scroll', scrollY: SHOW_SCROLL_THRESHOLD, modalOpen: false },
    false,
  );
  assert.equal(state, 'hidden');

  state = transitionRocketState(
    state,
    { type: 'scroll', scrollY: SHOW_SCROLL_THRESHOLD + 1, modalOpen: false },
    false,
  );
  assert.equal(state, 'visible');

  // Full launch progression: visible -> igniting -> launching -> resetting -> hidden
  state = transitionRocketState(state, { type: 'click' }, false);
  assert.equal(state, 'igniting');

  // Passive scroll events mid-launch must never interrupt flight
  assert.equal(
    transitionRocketState(
      state,
      { type: 'scroll', scrollY: 0, modalOpen: false },
      false,
    ),
    'igniting',
  );

  state = transitionRocketState(state, { type: 'ignition-complete' }, false);
  assert.equal(state, 'launching');
  const launchStyle = getRocketWrapperPresentation(state, false);
  assert.equal(launchStyle.transform, 'translate3d(0, -115vh, 0)');
  assert.equal(launchStyle.opacity, 0);
  assert.equal(launchStyle.visibility, 'visible');

  // Transition to 'resetting' enforces invisible, zero-transition transform reset
  state = transitionRocketState(state, { type: 'launch-complete' }, false);
  assert.equal(state, 'resetting');
  const resetStyle = getRocketWrapperPresentation(state, false);
  assert.equal(resetStyle.visibility, 'hidden');
  assert.equal(resetStyle.opacity, 0);
  assert.equal(resetStyle.pointerEvents, 'none');
  assert.equal(resetStyle.transition, 'none');
  assert.equal(resetStyle.transform, 'translate3d(0, 0, 0)');
  assert.equal(resetStyle.shouldRenderLoop, false);

  // Reset commit at top of page lands cleanly in 'hidden'
  state = transitionRocketState(
    state,
    { type: 'reset-committed', scrollY: 0, modalOpen: false },
    false,
  );
  assert.equal(state, 'hidden');

  // Modal opening during launch enters hidden resetting instead of dropping visibly
  assert.equal(
    transitionRocketState(
      'launching',
      { type: 'scroll', scrollY: 900, modalOpen: true },
      false,
    ),
    'resetting',
  );

  // Reduced motion click jumps directly to hidden without ignition/launch phases
  assert.equal(
    transitionRocketState('visible', { type: 'click' }, true),
    'hidden',
  );
});

test('HeroWorkbench core work disks map cleanly to Studio Monitor cross-link channels (plus kuryentipid & brewing-bad)', () => {
  const workDisks = getDisksByGroup('work');
  assert.equal(workDisks.length, 6);

  for (const channel of STUDIO_MONITOR_CHANNELS) {
    const disk = workDisks.find((d) => d.id === channel.heroDiskId);
    assert.ok(disk, `Studio Monitor channel "${channel.slug}" must map to a work disk`);
    assert.equal(channel.slug, disk.drawerSlug);
    assert.ok(resolveChannelProject(PROJECTS, channel.slug));
  }
  assert.ok(workDisks.some((d) => d.id === 'kuryentipid'));
  assert.ok(workDisks.some((d) => d.id === 'brewing-bad'));
});


