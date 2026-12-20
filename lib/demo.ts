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
    question: 'Which one for the drawing room?',
    mode: 'friends',
    createdAt,
    closedAt: null,
    expiresAt: createdAt + 30 * DAY,
    locale: 'en',
    options: [
      {
        id: 'demo01',
        index: 0,
        url: '/demo/shelf-of-four.svg',
        width: 400,
        height: 560,
        title: 'All four on the shelf',
        price: '18,000 each',
        note: 'Four in this one photo — tap the exact one you mean.',
        aiFilled: false,
        // Boxed over the four objects. These numbers and the geometry in
        // scripts/make-demo-art.ts have to move together.
        regions: [
          { id: 'r1aa', label: 'the green cushion', x: 0.04, y: 0.19, w: 0.43, h: 0.23, source: 'ai' },
          { id: 'r2bb', label: 'the clay pot', x: 0.53, y: 0.19, w: 0.43, h: 0.23, source: 'ai' },
          { id: 'r3cc', label: 'the standing lamp', x: 0.04, y: 0.69, w: 0.43, h: 0.23, source: 'ai' },
          { id: 'r4dd', label: 'the teal armchair', x: 0.53, y: 0.69, w: 0.43, h: 0.23, source: 'ai' },
        ],
      },
      {
        id: 'demo02',
        index: 1,
        url: '/demo/armchair-green.svg',
        width: 400,
        height: 560,
        title: 'The green armchair',
        price: '22,000',
        note: null,
        aiFilled: true,
        regions: [],
      },
      {
        id: 'demo03',
        index: 2,
        url: '/demo/armchair-rust.svg',
        width: 400,
        height: 560,
        title: 'The rust armchair',
        price: '19,500',
        note: null,
        aiFilled: true,
        regions: [],
      },
    ],
  };
}

const VOTES: Vote[] = [
  { voterId: 'demovoter000001', name: 'Amma', optionId: 'demo01', regionId: 'r3cc', reason: 'the lamp, bottom left on the shelf', at: 0 },
  { voterId: 'demovoter000002', name: 'Ayesha', optionId: 'demo01', regionId: 'r3cc', reason: 'goes with the curtains', at: 0 },
  { voterId: 'demovoter000003', name: 'Hina', optionId: 'demo02', regionId: null, reason: 'green sits better with the floor', at: 0 },
  { voterId: 'demovoter000004', name: 'Sana', optionId: 'demo01', regionId: 'r1aa', reason: null, at: 0 },
  { voterId: 'demovoter000005', name: 'Bilal', optionId: 'demo03', regionId: null, reason: 'rust hides the chai stains', at: 0 },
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
