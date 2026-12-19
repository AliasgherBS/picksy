import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createInput, createSession, closeSession } from '../lib/session.ts';
import {
  MAX_REASON,
  castVote,
  standing,
  tally,
  tallyEtag,
  voteInput,
  voteOf,
} from '../lib/vote.ts';
import { createMemoryStore, __setStoreForTests } from '../lib/redis.ts';
import type { Session } from '../lib/types.ts';

beforeEach(() => {
  __setStoreForTests(createMemoryStore());
});

async function session(options = 3, withRegions = false): Promise<Session> {
  return createSession(
    createInput.parse({
      question: 'Which one?',
      mode: 'friends',
      locale: 'en',
      options: Array.from({ length: options }, (_, index) => ({
        index,
        url: `/demo/o${index}.png`,
        width: 640,
        height: 800,
        title: `Option ${index + 1}`,
        price: null,
        note: null,
        aiFilled: false,
        regions:
          withRegions && index === 0
            ? [
                { x: 0.05, y: 0.1, w: 0.4, h: 0.3, source: 'picker', label: 'left' },
                { x: 0.55, y: 0.1, w: 0.4, h: 0.3, source: 'picker', label: 'right' },
              ]
            : [],
      })),
    }),
  );
}

const pick = (optionId: string, extra = {}) =>
  voteInput.parse({ optionId, ...extra });

test('one vote per voter: re-voting moves the count, it does not add', async () => {
  const one = await session();
  const [a, b] = one.options;

  await castVote(one, 'voter-aaaaaaaaaa', pick(a!.id));
  let counts = await tally(one);
  assert.equal(counts.total, 1);
  assert.equal(counts.counts.find((c) => c.optionId === a!.id)!.count, 1);

  await castVote(one, 'voter-aaaaaaaaaa', pick(b!.id));
  counts = await tally(one);
  assert.equal(counts.total, 1, 'still one voter');
  assert.equal(counts.counts.find((c) => c.optionId === a!.id)!.count, 0);
  assert.equal(counts.counts.find((c) => c.optionId === b!.id)!.count, 1);
});

test('different voters add up', async () => {
  const one = await session();
  const [a, b] = one.options;
  await castVote(one, 'voter-1111111111', pick(a!.id));
  await castVote(one, 'voter-2222222222', pick(a!.id));
  await castVote(one, 'voter-3333333333', pick(b!.id));
  const counts = await tally(one);
  assert.equal(counts.total, 3);
  assert.equal(counts.counts.find((c) => c.optionId === a!.id)!.count, 2);
  assert.equal(counts.counts.find((c) => c.optionId === b!.id)!.count, 1);
});

test('every option appears in the tally, including the ones with no votes', async () => {
  const one = await session(4);
  await castVote(one, 'voter-1111111111', pick(one.options[0]!.id));
  const counts = await tally(one);
  assert.equal(counts.counts.length, 4);
  assert.deepEqual(
    counts.counts.map((entry) => entry.count),
    [1, 0, 0, 0],
  );
});

test('a region vote is counted inside its option', async () => {
  const one = await session(2, true);
  const option = one.options[0]!;
  const [left, right] = option.regions;

  await castVote(one, 'voter-1111111111', pick(option.id, { regionId: left!.id }));
  await castVote(one, 'voter-2222222222', pick(option.id, { regionId: right!.id }));
  await castVote(one, 'voter-3333333333', pick(option.id, { regionId: right!.id }));

  const counts = await tally(one);
  const entry = counts.counts.find((c) => c.optionId === option.id)!;
  assert.equal(entry.count, 3, 'the option carries every vote inside it');
  assert.equal(entry.regions.find((r) => r.regionId === left!.id)!.count, 1);
  assert.equal(entry.regions.find((r) => r.regionId === right!.id)!.count, 2);
});

test('a region id that is not on that option is dropped, not stored', async () => {
  const one = await session(2, true);
  const plain = one.options[1]!;
  const strayRegion = one.options[0]!.regions[0]!.id;
  const result = await castVote(one, 'voter-1111111111', pick(plain.id, { regionId: strayRegion }));
  assert.equal(result.status, 'ok');
  assert.equal(result.status === 'ok' && result.vote.regionId, null);
});

test('voting on an option that is not in the session is refused', async () => {
  const one = await session();
  const result = await castVote(one, 'voter-1111111111', pick('nope12'));
  assert.equal(result.status, 'unknown_option');
});

test('a closed session refuses a vote', async () => {
  const one = await closeSession(await session());
  const result = await castVote(one, 'voter-1111111111', pick(one.options[0]!.id));
  assert.equal(result.status, 'closed');
});

test('a reason is capped at 120 characters and a blank one becomes null', async () => {
  const one = await session();
  const long = 'x'.repeat(400);
  assert.equal(voteInput.safeParse({ optionId: 'a', reason: long }).success, false);

  const result = await castVote(
    one,
    'voter-1111111111',
    pick(one.options[0]!.id, { reason: 'y'.repeat(MAX_REASON) }),
  );
  assert.equal(result.status === 'ok' && result.vote.reason!.length, MAX_REASON);

  const blank = await castVote(
    one,
    'voter-2222222222',
    pick(one.options[0]!.id, { reason: '   ', name: '  ' }),
  );
  assert.equal(blank.status === 'ok' && blank.vote.reason, null);
  assert.equal(blank.status === 'ok' && blank.vote.name, null);
});

test('a voter can read their own vote back', async () => {
  const one = await session();
  await castVote(one, 'voter-1111111111', pick(one.options[1]!.id, { name: 'Ayesha' }));
  const mine = await voteOf(one.id, 'voter-1111111111');
  assert.equal(mine?.optionId, one.options[1]!.id);
  assert.equal(mine?.name, 'Ayesha');
  assert.equal(await voteOf(one.id, 'voter-9999999999'), null);
  assert.equal(await voteOf(one.id, null), null);
});

test('the ETag changes when the tally changes and not otherwise', async () => {
  const one = await session();
  const before = tallyEtag(await tally(one));
  assert.equal(tallyEtag(await tally(one)), before, 'unchanged tally, unchanged tag');
  await castVote(one, 'voter-1111111111', pick(one.options[0]!.id));
  assert.notEqual(tallyEtag(await tally(one)), before);
});

test('standing reports the leader, the margin and a tie', async () => {
  const one = await session();
  const [a, b] = one.options;

  assert.equal(standing(await tally(one)).leaderId, null, 'nobody leads at zero');

  await castVote(one, 'voter-1111111111', pick(a!.id));
  await castVote(one, 'voter-2222222222', pick(a!.id));
  await castVote(one, 'voter-3333333333', pick(b!.id));
  const ahead = standing(await tally(one));
  assert.equal(ahead.leaderId, a!.id);
  assert.equal(ahead.leaderCount, 2);
  assert.equal(ahead.runnerUpCount, 1);
  assert.equal(ahead.tie, false);

  await castVote(one, 'voter-4444444444', pick(b!.id));
  const level = standing(await tally(one));
  assert.equal(level.tie, true);
  assert.equal(level.leaderId, null);
});

test('reasons come back newest first', async () => {
  const one = await session();
  await castVote(one, 'voter-1111111111', pick(one.options[0]!.id, { reason: 'first', name: 'A' }));
  await new Promise((resolve) => setTimeout(resolve, 3));
  await castVote(one, 'voter-2222222222', pick(one.options[0]!.id, { reason: 'second', name: 'B' }));
  const counts = await tally(one);
  assert.deepEqual(
    counts.reasons.map((line) => line.reason),
    ['second', 'first'],
  );
});
