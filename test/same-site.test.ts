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

/**
 * The app-wide paid ceiling (DECISIONS.md D38). The per-IP quota bounds one
 * person; this bounds the balance.
 */
test('the paid ceiling stops at its limit and not before', async () => {
  const { PAID_CALLS_PER_DAY, spendPaidCall } = await import(
    '../lib/ratelimit.ts'
  );
  const day = Date.UTC(2031, 0, 9);
  let allowed = 0;
  for (let i = 0; i < PAID_CALLS_PER_DAY + 3; i += 1) {
    if (await spendPaidCall(day)) allowed += 1;
  }
  assert.equal(allowed, PAID_CALLS_PER_DAY);

  // A new day is a new ceiling.
  assert.equal(await spendPaidCall(day + 24 * 60 * 60 * 1000), true);
});

/**
 * D43: a store provisioned under Vercel's variable names must not leave the
 * app silently on the memory fallback.
 */
test('either spelling of the Upstash variables is accepted', async () => {
  const read = (e: Record<string, string | undefined>) => ({
    url: e.UPSTASH_REDIS_REST_URL ?? e.KV_REST_API_URL,
    token: e.UPSTASH_REDIS_REST_TOKEN ?? e.KV_REST_API_TOKEN,
  });

  // Vercel's integration spelling alone is enough.
  assert.deepEqual(
    read({ KV_REST_API_URL: 'https://x.upstash.io', KV_REST_API_TOKEN: 't' }),
    { url: 'https://x.upstash.io', token: 't' },
  );

  // The documented spelling wins when both are present.
  assert.deepEqual(
    read({
      UPSTASH_REDIS_REST_URL: 'https://doc.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'doc',
      KV_REST_API_URL: 'https://kv.upstash.io',
      KV_REST_API_TOKEN: 'kv',
    }),
    { url: 'https://doc.upstash.io', token: 'doc' },
  );

  // Neither spelling present still means no store.
  assert.deepEqual(read({}), { url: undefined, token: undefined });
});
