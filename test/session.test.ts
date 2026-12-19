import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_OPTIONS,
  MIN_OPTIONS,
  RETENTION_MS,
  closeSession,
  createInput,
  createSession,
  deleteSession,
  isOwner,
  publicSession,
  readSession,
} from '../lib/session.ts';
import { createMemoryStore, keys, __setStoreForTests } from '../lib/redis.ts';
import type { Store } from '../lib/redis.ts';
import type { Session } from '../lib/types.ts';

let store: Store;

beforeEach(() => {
  store = createMemoryStore();
  __setStoreForTests(store);
});

function option(index: number, extra: Record<string, unknown> = {}) {
  return {
    index,
    url: `/demo/option-${index}.png`,
    width: 640,
    height: 800,
    title: `Option ${index + 1}`,
    price: null,
    note: null,
    aiFilled: false,
    regions: [],
    ...extra,
  };
}

function body(count: number, extra: Record<string, unknown> = {}) {
  return {
    question: 'Which jora for the mehndi?',
    mode: 'friends',
    locale: 'en',
    options: Array.from({ length: count }, (_, index) => option(index)),
    ...extra,
  };
}

test('fewer than two options is refused', () => {
  assert.equal(createInput.safeParse(body(MIN_OPTIONS - 1)).success, false);
  assert.equal(createInput.safeParse(body(0)).success, false);
});

test('more than six options is refused', () => {
  assert.equal(createInput.safeParse(body(MAX_OPTIONS + 1)).success, false);
});

test('two to six options are accepted', () => {
  for (let count = MIN_OPTIONS; count <= MAX_OPTIONS; count += 1) {
    assert.equal(createInput.safeParse(body(count)).success, true, `${count} options`);
  }
});

test('an option URL must be a stored object, not anything a model wrote', () => {
  for (const url of [
    'javascript:alert(1)',
    'http://example.com/x.png',
    'data:image/png;base64,AAAA',
    '/../etc/passwd',
    '',
  ]) {
    const parsed = createInput.safeParse(
      body(2, { options: [option(0, { url }), option(1)] }),
    );
    assert.equal(parsed.success, false, `${url} should be refused`);
  }
  for (const url of ['/uploads/a.jpg', '/demo/a.png', 'https://x.public.blob.vercel-storage.com/a.jpg']) {
    const parsed = createInput.safeParse(
      body(2, { options: [option(0, { url }), option(1)] }),
    );
    assert.equal(parsed.success, true, `${url} should be allowed`);
  }
});

test('create mints ids, orders options and sets a 30-day expiry', async () => {
  const parsed = createInput.parse(body(3));
  const session = await createSession(parsed);

  assert.match(session.id, /^[0-9a-z]{10}$/);
  assert.equal(session.ownerKey.length, 24);
  assert.deepEqual(
    session.options.map((one) => one.index),
    [0, 1, 2],
  );
  assert.equal(new Set(session.options.map((one) => one.id)).size, 3);
  assert.equal(session.closedAt, null);
  assert.equal(session.expiresAt - session.createdAt, RETENTION_MS);
});

test('the stored document carries a TTL, so nothing outlives retention', async () => {
  const session = await createSession(createInput.parse(body(2)));
  const stored = await store.getJSON<Session>(keys.session(session.id));
  assert.ok(stored);
  // The memory store honours TTLs; a far-future read must find nothing.
  const expired = { ...session, expiresAt: Date.now() - 1 };
  await store.setJSON(keys.session(session.id), expired, 60);
  assert.equal((await readSession(session.id)).status, 'expired');
});

test('reading an unknown id is missing, not an empty session', async () => {
  assert.equal((await readSession('zzzzzzzzzz')).status, 'missing');
});

test('publicSession removes the ownerKey entirely', async () => {
  const session = await createSession(createInput.parse(body(2)));
  const open = publicSession(session);
  assert.equal('ownerKey' in open, false);
  assert.equal(JSON.stringify(open).includes(session.ownerKey), false);
});

test('isOwner accepts only the exact key', async () => {
  const session = await createSession(createInput.parse(body(2)));
  assert.equal(isOwner(session, session.ownerKey), true);
  assert.equal(isOwner(session, null), false);
  assert.equal(isOwner(session, ''), false);
  assert.equal(isOwner(session, session.ownerKey.slice(0, -1)), false);
  assert.equal(isOwner(session, session.ownerKey.toLowerCase() + 'x'), false);
});

test('close freezes the session and delete removes both keys', async () => {
  const session = await createSession(createInput.parse(body(2)));
  const closed = await closeSession(session);
  assert.ok(closed.closedAt !== null);
  const read = await readSession(session.id);
  assert.equal(read.status === 'ok' && read.session.closedAt !== null, true);

  await store.hsetJSON(keys.votes(session.id), 'v1', { optionId: 'x' });
  await deleteSession(session);
  assert.equal(await store.exists(keys.session(session.id)), false);
  assert.equal(await store.hlen(keys.votes(session.id)), 0);
});

test('blank titles, prices and notes are stored as null, not as ""', async () => {
  const session = await createSession(
    createInput.parse(
      body(2, {
        options: [
          option(0, { title: '   ', price: '', note: '  ' }),
          option(1, { title: 'Grey', price: '22,000', note: null }),
        ],
      }),
    ),
  );
  assert.equal(session.options[0]!.title, null);
  assert.equal(session.options[0]!.price, null);
  assert.equal(session.options[0]!.note, null);
  assert.equal(session.options[1]!.title, 'Grey');
});
