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
        url: '/demo/rack-of-four.svg',
        width: 400,
        height: 370,
        title: 'All four on the rack',
        price: '18,000 each',
        note: 'Four in this one photo — tap the exact one you mean.',
        aiFilled: false,
        // Boxed over the four objects. These numbers and the geometry in
        // scripts/make-demo-art.ts have to move together.
        regions: [
          { id: 'r1aa', label: 'the green one', x: 0.01, y: 0.3, w: 0.23, h: 0.6, source: 'ai' },
          { id: 'r2bb', label: 'the red one', x: 0.26, y: 0.3, w: 0.23, h: 0.6, source: 'ai' },
          { id: 'r3cc', label: 'the orange one', x: 0.51, y: 0.3, w: 0.23, h: 0.6, source: 'ai' },
          { id: 'r4dd', label: 'the teal one', x: 0.76, y: 0.3, w: 0.23, h: 0.6, source: 'ai' },
        ],
      },
      {
        id: 'demo02',
        index: 1,
        url: '/demo/green-jora.svg',
        width: 400,
        height: 370,
        title: 'The green jora',
        price: '22,000',
        note: null,
        aiFilled: true,
        regions: [],
      },
      {
        id: 'demo03',
        index: 2,
        url: '/demo/red-kurti.svg',
        width: 400,
        height: 370,
        title: 'The red kurti',
        price: '19,500',
        note: null,
        aiFilled: true,
        regions: [],
      },
    ],
  };
}

const VOTES: Vote[] = [
  { voterId: 'demovoter000001', name: 'Amma', optionId: 'demo01', regionId: 'r3cc', reason: 'the orange one, third on the rack', at: 0 },
  { voterId: 'demovoter000002', name: 'Ayesha', optionId: 'demo01', regionId: 'r3cc', reason: 'goes with the mehndi theme', at: 0 },
  { voterId: 'demovoter000003', name: 'Hina', optionId: 'demo02', regionId: null, reason: 'green photographs better in daylight', at: 0 },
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
