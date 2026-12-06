import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getToggledTheme,
  parseStoredTheme,
  resolveInitialTheme,
} from './theme';

test('parseStoredTheme accepts only light or dark values', () => {
  assert.equal(parseStoredTheme('light'), 'light');
  assert.equal(parseStoredTheme('dark'), 'dark');
  assert.equal(parseStoredTheme('auto'), null);
  assert.equal(parseStoredTheme(null), null);
});

test('resolveInitialTheme prioritizes valid stored preference over system setting', () => {
  assert.equal(resolveInitialTheme('dark', false), 'dark');
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme(undefined, false), 'light');
});

test('getToggledTheme switches cleanly between light and dark', () => {
  assert.equal(getToggledTheme('light'), 'dark');
  assert.equal(getToggledTheme('dark'), 'light');
});
