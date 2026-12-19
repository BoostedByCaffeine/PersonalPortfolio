import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DISK_MANIFEST,
  getDiskById,
} from '../components/hero-workbench/data/diskManifest';
import { PROJECTS } from '../data/projects';
import {
  buildStudioMonitorChannels,
  computeMonitorPointerTilt,
  computeMonitorScrollStaging,
  consumePendingWorkbenchBootDisk,
  cycleStudioChannel,
  DEFAULT_STUDIO_CHANNEL_SLUG,
  formatContactSheetFrameCode,
  getStudioChannelBySlug,
  getStudioChannelsByGroup,
  getStudioScreenTabLabel,
  MONITOR_ENTRY_OFFSET_Y_PX,
  MONITOR_ENTRY_PITCH_DEG,
  MONITOR_MAX_TILT_DEG,
  requestWorkbenchDiskBoot,
  resolveChannelFromHash,
  resolveChannelProject,
  STUDIO_MONITOR_CHANNELS,
  toggleStudioViewMode,
} from './studioMonitor';

test('STUDIO_MONITOR_CHANNELS unifies 1 client flagship and 3 hobbyist lab channels with valid projects and CRT work disks', () => {
  assert.equal(STUDIO_MONITOR_CHANNELS.length, 4);
  assert.equal(DEFAULT_STUDIO_CHANNEL_SLUG, 'bloomhub');

  const flagship = getStudioChannelsByGroup('client-flagship');
  const lab = getStudioChannelsByGroup('hobbyist-lab');
  assert.deepEqual(
    flagship.map((c) => c.slug),
    ['bloomhub'],
  );
  assert.deepEqual(
    lab.map((c) => c.slug),
    ['klasik-3d', 'lilos-garden', 'aseet'],
  );

  for (const channel of STUDIO_MONITOR_CHANNELS) {
    const project = resolveChannelProject(PROJECTS, channel.slug);
    assert.ok(project, `Missing project for studio channel "${channel.slug}"`);
    const disk = getDiskById(channel.heroDiskId);
    assert.ok(disk, `Missing disk "${channel.heroDiskId}" in DISK_MANIFEST`);
    assert.equal(disk.group, 'work');
    assert.equal(disk.drawerSlug, channel.slug);
    assert.equal(disk.fileName, channel.diskFileName);
    assert.equal(
      channel.screenTabLabels.length,
      project.galleryScreens?.length ?? 0,
      `Screen tab label count must match galleryScreens for "${channel.slug}"`,
    );
  }

  // BloomHub live screen selector tabs preserve Storefront / POS Terminal / Owner Analytics
  const bloomhub = getStudioChannelBySlug('bloomhub');
  assert.equal(bloomhub.osCode, 'CH 01 // BLOOMHUB_PROD');
  assert.equal(bloomhub.statusLabel, 'PRODUCTION');
  assert.equal(getStudioScreenTabLabel(bloomhub, 0, 'Fallback'), 'Storefront');
  assert.equal(
    getStudioScreenTabLabel(bloomhub, 1, 'Fallback'),
    'POS Terminal',
  );
  assert.equal(
    getStudioScreenTabLabel(bloomhub, 2, 'Fallback'),
    'Owner Analytics',
  );
  assert.equal(getStudioScreenTabLabel(bloomhub, 99, 'Fallback'), 'Fallback');
  assert.equal(getStudioChannelBySlug('unknown').slug, 'bloomhub');
  assert.equal(
    DISK_MANIFEST.filter((d) => d.group === 'work').length,
    6,
  );
  assert.ok(STUDIO_MONITOR_CHANNELS.every((c) => DISK_MANIFEST.some((d) => d.id === c.heroDiskId)));
});

test('cycleStudioChannel, toggleStudioViewMode, and resolveChannelFromHash handle wrap-around and #work / #projects anchors', () => {
  assert.equal(cycleStudioChannel('bloomhub', 1).slug, 'klasik-3d');
  assert.equal(cycleStudioChannel('bloomhub', -1).slug, 'aseet');
  assert.equal(cycleStudioChannel('aseet', 1).slug, 'bloomhub');
  assert.equal(cycleStudioChannel('lilos-garden', -1).slug, 'klasik-3d');

  assert.equal(toggleStudioViewMode('overview'), 'specs');
  assert.equal(toggleStudioViewMode('specs'), 'overview');

  assert.equal(resolveChannelFromHash('#work'), 'bloomhub');
  assert.equal(resolveChannelFromHash('#projects'), 'kuryentipid');
  assert.equal(resolveChannelFromHash('#kuryentipid'), 'kuryentipid');
  assert.equal(resolveChannelFromHash('#aseet'), 'aseet');
  assert.equal(resolveChannelFromHash('#design'), null);
  assert.equal(resolveChannelFromHash(''), null);

  const dynamicChannels = buildStudioMonitorChannels(PROJECTS);
  assert.deepEqual(
    dynamicChannels.map((c) => c.slug),
    ['bloomhub', 'kuryentipid', 'klasik-3d', 'lilos-garden', 'aseet'],
  );
  const kuryenChannel = dynamicChannels[1];
  assert.equal(kuryenChannel.channelNumber, '02');
  assert.equal(kuryenChannel.group, 'hobbyist-lab');
  assert.equal(kuryenChannel.heroDiskId, 'kuryentipid');
  assert.equal(kuryenChannel.screenTabLabels.length, 11);
  assert.equal(kuryenChannel.screenTabLabels[0], 'Showcase');
});

test('computeMonitorScrollStaging pitches gently from 9deg / 24px to upright 0deg and flattens on mobile or reduced motion', () => {
  const vh = 900;
  // Below viewport entry -> max entry pitch & translateY
  const entry = computeMonitorScrollStaging(920, 620, vh, false, false);
  assert.equal(entry.progress, 0);
  assert.equal(entry.rotateXDeg, MONITOR_ENTRY_PITCH_DEG);
  assert.equal(entry.translateYPx, MONITOR_ENTRY_OFFSET_Y_PX);
  assert.equal(entry.isSettled, false);

  // Mid scroll -> monotonic settle between 0 and max
  const mid = computeMonitorScrollStaging(520, 620, vh, false, false);
  assert.ok(mid.progress > 0 && mid.progress < 1);
  assert.ok(mid.rotateXDeg > 0 && mid.rotateXDeg < MONITOR_ENTRY_PITCH_DEG);
  assert.ok(mid.translateYPx > 0 && mid.translateYPx < MONITOR_ENTRY_OFFSET_Y_PX);

  // Center/top reading zone -> upright settled at 0deg / 0px
  const settled = computeMonitorScrollStaging(180, 620, vh, false, false);
  assert.equal(settled.progress, 1);
  assert.equal(settled.rotateXDeg, 0);
  assert.equal(settled.translateYPx, 0);
  assert.equal(settled.isSettled, true);

  // Disabled cleanly under prefers-reduced-motion or mobile (<768px)
  const reduced = computeMonitorScrollStaging(920, 620, vh, true, false);
  assert.equal(reduced.rotateXDeg, 0);
  assert.equal(reduced.translateYPx, 0);
  assert.equal(reduced.isSettled, true);

  const mobile = computeMonitorScrollStaging(920, 620, vh, false, true);
  assert.equal(mobile.rotateXDeg, 0);
  assert.equal(mobile.translateYPx, 0);
  assert.equal(mobile.isSettled, true);
});

test('computeMonitorPointerTilt clamps desktop tilt to ±3.5deg once settled and zeros out on mobile or reduced motion', () => {
  const center = computeMonitorPointerTilt(0, 0, 1, false, false);
  assert.deepEqual(center, {
    rotateXDeg: 0,
    rotateYDeg: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
  });

  // Extreme pointer coords clamp tightly to ±3.5deg
  const extreme = computeMonitorPointerTilt(4, -4, 1, false, false);
  assert.equal(extreme.rotateYDeg, MONITOR_MAX_TILT_DEG);
  assert.equal(extreme.rotateXDeg, MONITOR_MAX_TILT_DEG);
  assert.ok(extreme.shadowOffsetX < 0);

  // Unsettled scroll pose suppresses hover tilt completely
  const unsettled = computeMonitorPointerTilt(1, 1, 0.5, false, false);
  assert.equal(unsettled.rotateXDeg, 0);
  assert.equal(unsettled.rotateYDeg, 0);

  // Reduced motion and mobile disable pointer tilt
  const reduced = computeMonitorPointerTilt(1, 1, 1, true, false);
  assert.equal(reduced.rotateXDeg, 0);
  assert.equal(reduced.rotateYDeg, 0);

  const mobile = computeMonitorPointerTilt(1, 1, 1, false, true);
  assert.equal(mobile.rotateXDeg, 0);
  assert.equal(mobile.rotateYDeg, 0);
});

test('requestWorkbenchDiskBoot queues pending boot requests once and formatContactSheetFrameCode formats TABLE 03 frames', () => {
  const dispatched = requestWorkbenchDiskBoot('bloomhub-pos', 'bloomhub');
  assert.deepEqual(dispatched, {
    diskId: 'bloomhub-pos',
    projectSlug: 'bloomhub',
  });
  assert.deepEqual(consumePendingWorkbenchBootDisk(), dispatched);
  assert.equal(consumePendingWorkbenchBootDisk(), null);

  assert.equal(formatContactSheetFrameCode('01'), 'FRAME 01A');
  assert.equal(formatContactSheetFrameCode('05'), 'FRAME 05A');
  assert.equal(formatContactSheetFrameCode(3), 'FRAME 03A');
  assert.equal(formatContactSheetFrameCode(''), 'FRAME 01A');
});
