/**
 * Readable links (DECISIONS.md D50).
 *
 * The slug is decoration; the id is the truth. These tests mostly exist to
 * prove that the decoration can never cost anyone a session.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveSessionId, sessionPath, slugFor } from '../lib/slug.ts';

test('the question becomes the readable part of the link', () => {
  assert.equal(slugFor('Which one for the mehndi?'), 'mehndi');
  assert.equal(
    slugFor('Which one should I order for the shop?'),
    'order-shop',
  );
  assert.equal(sessionPath('4j768b24jm', 'Which one for the mehndi?'),
    '/s/mehndi-4j768b24jm');
});

test('option names stand in when the question will not do', () => {
  assert.equal(
    slugFor('Which one?', ['Brown leather belt', 'Black suede belt']),
    'brown-leather-belt-black-suede',
  );
});

test('a slug never repeats a word and never runs long', () => {
  const slug = slugFor('belts belts belts', ['Belt', 'belt', 'BELT']);
  assert.equal(slug, 'belts-belt');

  const long = slugFor(
    'Which of these absolutely magnificent embroidered wedding outfits should we choose',
  );
  assert.ok(long.length <= 40, `slug too long: ${long}`);
  assert.ok(!long.endsWith('-'), 'slug ends in a hyphen');
});

test('a question with no Latin letters falls back to a bare id', () => {
  assert.equal(slugFor('مہندی کے لیے کون سا؟'), '');
  assert.equal(sessionPath('4j768b24jm', 'مہندی کے لیے کون سا؟'), '/s/4j768b24jm');
});

test('the id comes back out, with or without a slug in front', () => {
  assert.equal(resolveSessionId('4j768b24jm'), '4j768b24jm');
  assert.equal(resolveSessionId('mehndi-4j768b24jm'), '4j768b24jm');
  assert.equal(
    resolveSessionId('anything-at-all-you-like-4j768b24jm'),
    '4j768b24jm',
  );
});

test('a link already in the world keeps working after the slug changes', () => {
  // The whole point of putting the id last: the session can be renamed, or
  // the slug rules changed, and every link ever sent still resolves.
  const id = '4j768b24jm';
  for (const slug of ['', 'mehndi', 'order-shop', 'something-else-entirely']) {
    const path = slug ? `/s/${slug}-${id}` : `/s/${id}`;
    assert.equal(resolveSessionId(path.slice('/s/'.length)), id);
  }
});

test('junk resolves to nothing rather than to a store lookup', () => {
  assert.equal(resolveSessionId('mehndi'), null);
  assert.equal(resolveSessionId(''), null);
  assert.equal(resolveSessionId('../../etc/passwd'), null);
  // Right length, but no hyphen boundary: not a slugged id.
  assert.equal(resolveSessionId('xx4j768b24jm'), null);
  // Uppercase is not in the session alphabet.
  assert.equal(resolveSessionId('mehndi-4J768B24JM'), null);
});
