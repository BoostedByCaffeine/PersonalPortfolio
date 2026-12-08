import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isChristmasSeason,
  parseChristmasUrlOverride,
  parseStoredChristmasPreference,
  resolveChristmasState,
} from './seasonal';

test('isChristmasSeason strictly enforces December 1 through January 6 inclusive', () => {
  assert.equal(isChristmasSeason(new Date(2026, 10, 30)), false); // Nov 30
  assert.equal(isChristmasSeason(new Date(2026, 11, 1)), true); // Dec 1
  assert.equal(isChristmasSeason(new Date(2026, 11, 25)), true); // Dec 25
  assert.equal(isChristmasSeason(new Date(2026, 11, 31)), true); // Dec 31
  assert.equal(isChristmasSeason(new Date(2027, 0, 1)), true); // Jan 1
  assert.equal(isChristmasSeason(new Date(2027, 0, 6)), true); // Jan 6
  assert.equal(isChristmasSeason(new Date(2027, 0, 7)), false); // Jan 7
  assert.equal(isChristmasSeason(new Date(2026, 6, 15)), false); // Jul 15
});

test('parseStoredChristmasPreference accepts only strict on/off values', () => {
  assert.equal(parseStoredChristmasPreference('on'), 'on');
  assert.equal(parseStoredChristmasPreference('off'), 'off');
  assert.equal(parseStoredChristmasPreference('true'), null);
  assert.equal(parseStoredChristmasPreference(''), null);
  assert.equal(parseStoredChristmasPreference(null), null);
  assert.equal(parseStoredChristmasPreference(undefined), null);
});

test('parseChristmasUrlOverride parses ?xmas=1/on/true and ?xmas=0/off/false safely', () => {
  assert.equal(parseChristmasUrlOverride('?xmas=1'), 'on');
  assert.equal(parseChristmasUrlOverride('?xmas=on'), 'on');
  assert.equal(parseChristmasUrlOverride('?foo=bar&xmas=TRUE'), 'on');
  assert.equal(parseChristmasUrlOverride('?xmas=0'), 'off');
  assert.equal(parseChristmasUrlOverride('?xmas=off'), 'off');
  assert.equal(parseChristmasUrlOverride('?xmas=false'), 'off');
  assert.equal(parseChristmasUrlOverride('?xmas=maybe'), null);
  assert.equal(parseChristmasUrlOverride('?project=bloomhub'), null);
  assert.equal(parseChristmasUrlOverride(''), null);
  assert.equal(parseChristmasUrlOverride(null), null);
});

test('resolveChristmasState enforces automatic post-season removal and URL preview overrides', () => {
  const inSeason = new Date(2026, 11, 8); // Dec 8
  const outOfSeason = new Date(2027, 0, 7); // Jan 7

  // In-season defaults to ON and respects user toggle OFF
  assert.deepEqual(resolveChristmasState(null, inSeason, ''), {
    isSeasonActive: true,
    isChristmasEnabled: true,
  });
  assert.deepEqual(resolveChristmasState('on', inSeason, ''), {
    isSeasonActive: true,
    isChristmasEnabled: true,
  });
  assert.deepEqual(resolveChristmasState('off', inSeason, ''), {
    isSeasonActive: true,
    isChristmasEnabled: false,
  });

  // Out-of-season forcibly disables Christmas Mode even if stale 'on' remains in localStorage
  assert.deepEqual(resolveChristmasState('on', outOfSeason, ''), {
    isSeasonActive: false,
    isChristmasEnabled: false,
  });
  assert.deepEqual(resolveChristmasState(null, outOfSeason, ''), {
    isSeasonActive: false,
    isChristmasEnabled: false,
  });

  // URL preview override ?xmas=1 enables seasonal mode outside December (and still honors manual toggle off)
  assert.deepEqual(resolveChristmasState(null, outOfSeason, '?xmas=1'), {
    isSeasonActive: true,
    isChristmasEnabled: true,
  });
  assert.deepEqual(resolveChristmasState('off', outOfSeason, '?xmas=1'), {
    isSeasonActive: true,
    isChristmasEnabled: false,
  });

  // URL override ?xmas=0 simulates post-season auto-removal even during December
  assert.deepEqual(resolveChristmasState('on', inSeason, '?xmas=0'), {
    isSeasonActive: false,
    isChristmasEnabled: false,
  });
});
