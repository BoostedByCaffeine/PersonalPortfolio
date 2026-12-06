import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS } from '../data/projects';
import {
  buildProjectRelativeUrl,
  cycleScreenIndex,
  formatLightboxCounter,
  getDrawerSections,
  parseProjectSlugFromSearch,
} from './drawerNavigation';

test('getDrawerSections includes Architecture when present and adapts Screens vs Wireframes label', () => {
  const bloomhubSections = getDrawerSections(PROJECTS[0]);
  assert.deepEqual(
    bloomhubSections.map((s) => s.label),
    ['Specs', 'Problem', 'Architecture', 'Screens', 'Decisions'],
  );

  const syntheticWireframeProject = {
    ...PROJECTS[0],
    architectureLayers: undefined,
    galleryScreens: undefined,
  };
  assert.deepEqual(
    getDrawerSections(syntheticWireframeProject).map((s) => s.label),
    ['Specs', 'Problem', 'Wireframes', 'Decisions'],
  );
});

test('cycleScreenIndex wraps cleanly at boundaries and formatLightboxCounter zero-pads values', () => {
  assert.equal(cycleScreenIndex(0, 5, -1), 4);
  assert.equal(cycleScreenIndex(4, 5, 1), 0);
  assert.equal(cycleScreenIndex(1, 5, 1), 2);
  assert.equal(cycleScreenIndex(0, 0, 1), -1);

  assert.equal(formatLightboxCounter(0, 5), '01 / 05');
  assert.equal(formatLightboxCounter(1, 6), '02 / 06');
  assert.equal(formatLightboxCounter(9, 12), '10 / 12');
});

test('parseProjectSlugFromSearch validates slugs against PROJECTS and buildProjectRelativeUrl preserves hash/params', () => {
  assert.equal(parseProjectSlugFromSearch('?project=aseet', PROJECTS), 'aseet');
  assert.equal(
    parseProjectSlugFromSearch('?utm=1&project=bloomhub', PROJECTS),
    'bloomhub',
  );
  assert.equal(parseProjectSlugFromSearch('?project=unknown', PROJECTS), null);
  assert.equal(parseProjectSlugFromSearch('', PROJECTS), null);

  assert.equal(
    buildProjectRelativeUrl('https://example.com/PersonalPortfolio/#lab', 'aseet'),
    '/PersonalPortfolio/?project=aseet#lab',
  );
  assert.equal(
    buildProjectRelativeUrl(
      'https://example.com/PersonalPortfolio/?project=aseet#lab',
      null,
    ),
    '/PersonalPortfolio/#lab',
  );
});
