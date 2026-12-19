import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_CALLS_PER_DAY,
  REQUESTS_PER_MINUTE,
  limitIp,
  spendAiCall,
} from '../lib/ratelimit.ts';
import { createMemoryStore, __setStoreForTests } from '../lib/redis.ts';
import { rateLimited } from '../lib/http.ts';

beforeEach(() => {
  __setStoreForTests(createMemoryStore());
});

test('the window allows exactly the quota and refuses the next one', async () => {
  const now = Date.now();
  for (let n = 1; n <= REQUESTS_PER_MINUTE; n += 1) {
    const result = await limitIp('203.0.113.1', now);
    assert.equal(result.ok, true, `request ${n} should pass`);
  }
  const over = await limitIp('203.0.113.1', now);
  assert.equal(over.ok, false);
  assert.ok(over.ok === false && over.retryAfter > 0 && over.retryAfter <= 60);
});

test('the window rolls over', async () => {
  const now = Date.now();
  for (let n = 0; n < REQUESTS_PER_MINUTE + 5; n += 1) await limitIp('198.51.100.7', now);
  assert.equal((await limitIp('198.51.100.7', now)).ok, false);
  // One minute later is a different window, and a different key.
  assert.equal((await limitIp('198.51.100.7', now + 60_000)).ok, true);
});

test('one IP going over does not touch another', async () => {
  const now = Date.now();
  for (let n = 0; n < REQUESTS_PER_MINUTE + 1; n += 1) await limitIp('203.0.113.9', now);
  assert.equal((await limitIp('203.0.113.9', now)).ok, false);
  assert.equal((await limitIp('203.0.113.10', now)).ok, true);
});

test('a 429 carries the §11.2 error shape and Retry-After', async () => {
  const response = rateLimited(17.2);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('Retry-After'), '18');
  const body = (await response.json()) as { error: { code: string; message: string } };
  assert.equal(body.error.code, 'rate_limited');
  assert.ok(body.error.message.length > 0);
  assert.ok(!/undefined|null|\[object/.test(body.error.message));
});

test('the AI quota degrades rather than failing', async () => {
  const now = Date.now();
  for (let n = 1; n <= AI_CALLS_PER_DAY; n += 1) {
    const spent = await spendAiCall('192.0.2.4', now);
    assert.equal(spent.allowed, true, `AI call ${n} should be allowed`);
  }
  const over = await spendAiCall('192.0.2.4', now);
  assert.equal(over.allowed, false);
  assert.equal(over.left, 0);
  // Tomorrow is a different key.
  const tomorrow = await spendAiCall('192.0.2.4', now + 24 * 60 * 60 * 1000);
  assert.equal(tomorrow.allowed, true);
});

test('a store that throws never becomes a wall', async () => {
  __setStoreForTests({
    ...createMemoryStore(),
    incrWithTtl: async () => {
      throw new Error('store is down');
    },
  });
  assert.equal((await limitIp('203.0.113.2')).ok, true);
  assert.equal((await spendAiCall('203.0.113.2')).allowed, true);
});
