/**
 * The same-site guard (§11.3 as extended by DECISIONS.md D36). The case that
 * matters most is the one that looks like an omission: no Origin at all must
 * fail, because that is what a scripted loop sends.
 */
import { strict as assert } from 'node:assert';
import test from 'node:test';
import { sameSite } from '../lib/http.ts';

const req = (headers: Record<string, string>) =>
  new Request('https://picksy.example/api/session', {
    method: 'POST',
    headers,
  });

test('a POST from the app itself passes', () => {
  assert.equal(
    sameSite(
      req({
        origin: 'https://picksy.example',
        host: 'picksy.example',
        'sec-fetch-site': 'same-origin',
      }),
    ),
    true,
  );
});

test('a request with no Origin fails', () => {
  assert.equal(sameSite(req({ host: 'picksy.example' })), false);
});

test('another site fails', () => {
  assert.equal(
    sameSite(req({ origin: 'https://evil.example', host: 'picksy.example' })),
    false,
  );
});

test('sec-fetch-site alone is enough to refuse', () => {
  assert.equal(
    sameSite(
      req({
        origin: 'https://picksy.example',
        host: 'picksy.example',
        'sec-fetch-site': 'cross-site',
      }),
    ),
    false,
  );
});

test('the forwarded host wins behind a proxy', () => {
  // Vercel's internal `host` is not the public one; checking it alone would
  // refuse the app's own browser traffic.
  assert.equal(
    sameSite(
      req({
        origin: 'https://picksy.example',
        'x-forwarded-host': 'picksy.example',
        host: 'picksy-xyz.vercel.internal',
      }),
    ),
    true,
  );
});

test('a port difference is a different site', () => {
  assert.equal(
    sameSite(req({ origin: 'http://localhost:3001', host: 'localhost:3000' })),
    false,
  );
});

test('a junk Origin fails rather than throwing', () => {
  assert.equal(sameSite(req({ origin: 'not a url', host: 'picksy.example' })), false);
});
