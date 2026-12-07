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

test('getDrawerSections adapts labels for engineering case studies, Editorial Print spreads, and Figma prototypes', () => {
  const bloomhubSections = getDrawerSections(PROJECTS[0]);
  assert.deepEqual(
    bloomhubSections.map((s) => s.label),
    ['Specs', 'Problem', 'Architecture', 'Screens', 'Decisions'],
  );

  const magazine = PROJECTS.find((p) => p.slug === 'school-magazine-editorial')!;
  assert.deepEqual(
    getDrawerSections(magazine).map((s) => s.label),
    ['Specs', 'Problem', 'Publication', 'Spreads', 'Decisions'],
  );

  const figmaTemplate = PROJECTS.find((p) => p.slug === 'figma-uiux-template-01')!;
  assert.deepEqual(
    getDrawerSections(figmaTemplate).map((s) => s.label),
    ['Specs', 'Problem', 'Screens & Prototype', 'Decisions'],
  );

  const syntheticWireframeProject = {
    ...PROJECTS[0],
    architectureLayers: undefined,
    galleryScreens: undefined,
    spreads: undefined,
    editorialSpecs: undefined,
    prototype: undefined,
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

test('parseProjectSlugFromSearch validates slugs across all tiers and buildProjectRelativeUrl preserves hash/params', () => {
  assert.equal(parseProjectSlugFromSearch('?project=aseet', PROJECTS), 'aseet');
  assert.equal(
    parseProjectSlugFromSearch('?project=school-magazine-editorial', PROJECTS),
    'school-magazine-editorial',
  );
  assert.equal(
    parseProjectSlugFromSearch('?utm=1&project=bloomhub', PROJECTS),
    'bloomhub',
  );
  assert.equal(parseProjectSlugFromSearch('?project=unknown', PROJECTS), null);
  assert.equal(parseProjectSlugFromSearch('', PROJECTS), null);

  assert.equal(
    buildProjectRelativeUrl('https://example.com/PersonalPortfolio/#design', 'figma-uiux-template-01'),
    '/PersonalPortfolio/?project=figma-uiux-template-01#design',
  );
  assert.equal(
    buildProjectRelativeUrl(
      'https://example.com/PersonalPortfolio/?project=aseet#projects',
      null,
    ),
    '/PersonalPortfolio/#projects',
  );
});
