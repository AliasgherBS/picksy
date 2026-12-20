/**
 * The sample session (§7.1 P1, §17.2).
 *
 * A judge opening a cold URL must be able to vote in something that already
 * has votes on it, so the landing page embeds this session and `/demo` sends
 * them to it. It is a fixed id with fixed option and region ids, rebuilt
 * from this file whenever it is missing, which makes seeding idempotent and
 * makes the demo survive a store that was wiped.
 */
import { keys, store, SESSION_TTL_SECONDS } from './redis.ts';
import { putSession, readSession } from './session.ts';
import type { Session, Vote } from './types.ts';

export const DEMO_ID = 'picksydemo';

const DAY = 24 * 60 * 60 * 1000;

function session(): Session {
  const createdAt = Date.now() - 2 * 60 * 60 * 1000;
  return {
    id: DEMO_ID,
    // Not a secret: this session is a public exhibit, and the key is here so
    // the demo can never hand anyone else's session away.
    ownerKey: 'demo-owner-key-not-a-secret',
    question: 'Which one for the mehndi?',
    mode: 'friends',
    createdAt,
    closedAt: null,
    expiresAt: createdAt + 30 * DAY,
    locale: 'en',
    options: [
      {
        id: 'demo01',
        index: 0,
        url: '/demo/counter-of-four.png',
        width: 640,
        height: 800,
        title: 'The four on the counter',
        price: '18,000 each',
        note: 'Tap the exact one you mean.',
        aiFilled: false,
        regions: [
          { id: 'r1aa', label: 'first from the left', x: 0.07, y: 0.1, w: 0.4, h: 0.38, source: 'ai' },
          { id: 'r2bb', label: 'second from the left', x: 0.52, y: 0.1, w: 0.4, h: 0.38, source: 'ai' },
          { id: 'r3cc', label: 'third from the left', x: 0.07, y: 0.53, w: 0.4, h: 0.38, source: 'ai' },
          { id: 'r4dd', label: 'fourth from the left', x: 0.52, y: 0.53, w: 0.4, h: 0.38, source: 'ai' },
        ],
      },
      {
        id: 'demo02',
        index: 1,
        url: '/demo/option-green.png',
        width: 640,
        height: 800,
        title: 'The green one',
        price: '22,000',
        note: null,
        aiFilled: true,
        regions: [],
      },
      {
        id: 'demo03',
        index: 2,
        url: '/demo/option-red.png',
        width: 640,
        height: 800,
        title: 'The red one',
        price: '19,500',
        note: null,
        aiFilled: true,
        regions: [],
      },
    ],
  };
}

const VOTES: Vote[] = [
  { voterId: 'demovoter000001', name: 'Amma', optionId: 'demo01', regionId: 'r3cc', reason: 'the third one, with the gold work', at: 0 },
  { voterId: 'demovoter000002', name: 'Ayesha', optionId: 'demo01', regionId: 'r3cc', reason: 'goes with the mehndi', at: 0 },
  { voterId: 'demovoter000003', name: 'Hina', optionId: 'demo02', regionId: null, reason: 'green is safer in photos', at: 0 },
  { voterId: 'demovoter000004', name: 'Sana', optionId: 'demo01', regionId: 'r1aa', reason: null, at: 0 },
  { voterId: 'demovoter000005', name: 'Bilal', optionId: 'demo03', regionId: null, reason: 'red for a night function', at: 0 },
  { voterId: 'demovoter000006', name: null, optionId: 'demo01', regionId: 'r3cc', reason: null, at: 0 },
];

/**
 * Write the demo session and its votes if they are not already there.
 * Idempotent: running it twice changes nothing, and it never overwrites the
 * votes real visitors have cast.
 */
export async function ensureDemo(): Promise<'created' | 'present'> {
  const existing = await readSession(DEMO_ID);
  if (existing.status === 'ok') return 'present';

  const seeded = session();
  await putSession(seeded);

  const at = seeded.createdAt;
  const key = keys.votes(DEMO_ID);
  for (const [index, vote] of VOTES.entries()) {
    await store().hsetJSON(key, vote.voterId, {
      ...vote,
      at: at + (index + 1) * 90_000,
    });
  }
  await store().expire(key, SESSION_TTL_SECONDS);
  return 'created';
}
