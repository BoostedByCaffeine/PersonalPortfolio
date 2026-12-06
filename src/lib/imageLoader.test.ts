import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAssetUrl } from './imageLoader';

test('resolveAssetUrl prepends repository basePath to local public asset paths', () => {
  assert.equal(
    resolveAssetUrl('/assets/aistudio/formal_pic_085b26e6.png', '/PersonalPortfolio'),
    '/PersonalPortfolio/assets/aistudio/formal_pic_085b26e6.png',
  );
  assert.equal(
    resolveAssetUrl('assets/aistudio/formal_pic_085b26e6.png', '/PersonalPortfolio/'),
    '/PersonalPortfolio/assets/aistudio/formal_pic_085b26e6.png',
  );
});

test('resolveAssetUrl avoids double-prefixing and passes external or empty basePath URLs through cleanly', () => {
  assert.equal(
    resolveAssetUrl('/PersonalPortfolio/assets/photo.png', '/PersonalPortfolio'),
    '/PersonalPortfolio/assets/photo.png',
  );
  assert.equal(
    resolveAssetUrl('/assets/photo.png', ''),
    '/assets/photo.png',
  );
  assert.equal(
    resolveAssetUrl('https://example.com/photo.png', '/PersonalPortfolio'),
    'https://example.com/photo.png',
  );
});
