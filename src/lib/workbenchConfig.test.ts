import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DISK_MANIFEST,
  getDisksByGroup,
} from '../components/hero-workbench/data/diskManifest';
import {
  computeBatchPurity,
  stepReactorBatch,
} from '../components/hero-workbench/engine/disks/portfolio/BrewingBadMini';
import {
  calculateHouseholdBill,
  createDefaultAppliances,
} from '../components/hero-workbench/engine/disks/portfolio/KuryenTipidMini';
import {
  DEFAULT_WORKBENCH_CONFIG,
  getVisibleDisksForGroup,
  isDiskBootable,
  mergeWorkbenchConfig,
  resolveDefaultBootDisk,
  resolveEffectiveDiskStatus,
} from './workbenchConfig';

test('disk manifest contains 6 work disks and 7 arcade disks (13 total)', () => {
  assert.equal(DISK_MANIFEST.length, 13);
  assert.equal(getDisksByGroup('work').length, 6);
  assert.equal(getDisksByGroup('arcade').length, 7);
});

test('Arcade-Only mode hides all work disks and keeps arcade disks active', () => {
  const cfg = mergeWorkbenchConfig({ workDisksEnabled: false });
  assert.equal(getVisibleDisksForGroup(DISK_MANIFEST, 'work', cfg).length, 0);
  assert.equal(getVisibleDisksForGroup(DISK_MANIFEST, 'arcade', cfg).length, 7);
  assert.equal(isDiskBootable('bloomhub-pos', 'work', cfg), false);
  assert.equal(isDiskBootable('kuryentipid', 'work', cfg), false);
  assert.equal(isDiskBootable('super-tonio', 'arcade', cfg), true);
});

test('per-disk locked & hidden overrides resolve deterministically and fall back defaultBootDiskId', () => {
  const cfg = mergeWorkbenchConfig({
    defaultBootDiskId: 'brewing-bad',
    diskOverrides: {
      'brewing-bad': { status: 'locked', statusLabel: 'LAB V2 WIP' },
      snake: { status: 'hidden' },
    },
  });
  const bb = resolveEffectiveDiskStatus('brewing-bad', 'work', cfg);
  assert.equal(bb.status, 'locked');
  assert.equal(bb.statusLabel, 'LAB V2 WIP');
  assert.equal(isDiskBootable('brewing-bad', 'work', cfg), false);

  const visibleWork = getVisibleDisksForGroup(DISK_MANIFEST, 'work', cfg);
  assert.equal(visibleWork.some((d) => d.id === 'brewing-bad'), true); // locked stays visible

  const visibleArcade = getVisibleDisksForGroup(DISK_MANIFEST, 'arcade', cfg);
  assert.equal(visibleArcade.some((d) => d.id === 'snake'), false); // hidden disappears

  // Default boot disk falls back safely to active arcade disk
  assert.equal(resolveDefaultBootDisk(cfg), 'super-tonio');
  assert.equal(DEFAULT_WORKBENCH_CONFIG.workDisksEnabled, true);
});

test('KuryenTipid bill simulator computes ±12% band and duty-cycle load accurately', () => {
  const apps = createDefaultAppliances();
  const bill = calculateHouseholdBill(apps, 12.5, 1800);
  assert.ok(bill.dailyKwh > 0);
  assert.equal(bill.lowPeso, Math.round(bill.monthlyPeso * 0.88));
  assert.equal(bill.highPeso, Math.round(bill.monthlyPeso * 1.12));
  assert.ok(bill.comfortScore > 0 && bill.comfortScore <= 100);
});

test('Brewing Bad reactor physics rewards optimal band and caps purity at 99.1%', () => {
  const optimal = stepReactorBatch(
    {
      heat: 50,
      pressure: 20,
      fogDensity: 0.2,
      progress: 10,
      stabilityTicks: 1,
      venting: false,
      shift: 1,
    },
    1,
  );
  assert.ok(optimal.progress > 10);
  assert.equal(optimal.overpressured, false);

  const vented = stepReactorBatch(
    {
      heat: 82,
      pressure: 80,
      fogDensity: 0.7,
      progress: 50,
      stabilityTicks: 1,
      venting: true,
      shift: 1,
    },
    1,
  );
  assert.ok(vented.heat < 82);
  assert.ok(vented.pressure < 80);

  assert.equal(computeBatchPurity(10, 0, 50), 99.1);
  assert.ok(computeBatchPurity(2, 8, 95) < 80);
});
