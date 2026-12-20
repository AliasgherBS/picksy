/**
 * Casting a vote, counting the tally, and the ETag that makes an idle poll
 * free (§9.3, §9.7, §11.2). Server-only.
 *
 * Votes live in the hash `votes:{sessionId}`, field = voterId. One vote per
 * voter; re-voting overwrites. That makes "change your mind" free and keeps
 * tallies honest without a lock.
 */
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { MAX_REASON, MAX_VOTES } from './limits.ts';
import { SESSION_TTL_SECONDS, keys, store } from './redis.ts';
import type { Session, Tally, TallyEntry, Vote } from './types.ts';

export { MAX_REASON, MAX_VOTES } from './limits.ts';
/** How many reason lines the tally carries back. */
const REASONS_RETURNED = 20;

export const voteInput = z.object({
  optionId: z.string().trim().min(1).max(12),
  regionId: z.string().trim().min(1).max(12).nullish(),
  name: z.string().trim().max(24).nullish(),
  reason: z.string().trim().max(MAX_REASON).nullish(),
});

export type VoteInput = z.output<typeof voteInput>;

export type CastResult =
  | { status: 'ok'; vote: Vote; tally: Tally }
  | { status: 'closed' }
  | { status: 'unknown_option' }
  | { status: 'full'; tally: Tally };

export async function castVote(
  session: Session,
  voterId: string,
  input: VoteInput,
): Promise<CastResult> {
  if (session.closedAt !== null) return { status: 'closed' };

  const option = session.options.find((one) => one.id === input.optionId);
  if (!option) return { status: 'unknown_option' };

  const regionId =
    input.regionId && option.regions.some((region) => region.id === input.regionId)
      ? input.regionId
      : null;

  const key = keys.votes(session.id);
  const existing = await store().hgetJSON<Vote>(key, voterId);
  if (!existing && (await store().hlen(key)) >= MAX_VOTES) {
    return { status: 'full', tally: await tally(session) };
  }

  const vote: Vote = {
    voterId,
    name: input.name?.trim() || null,
    optionId: option.id,
    regionId,
    reason: input.reason?.trim().slice(0, MAX_REASON) || null,
    at: Date.now(),
  };

  await store().hsetJSON(key, voterId, vote);
  await store().expire(key, SESSION_TTL_SECONDS);

  return { status: 'ok', vote, tally: await tally(session) };
}

export async function voteOf(
  sessionId: string,
  voterId: string | null,
): Promise<Vote | null> {
  if (!voterId) return null;
  return store().hgetJSON<Vote>(keys.votes(sessionId), voterId);
}

export async function allVotes(sessionId: string): Promise<Vote[]> {
  const byVoter = await store().hgetAllJSON<Vote>(keys.votes(sessionId));
  return Object.values(byVoter);
}

/** Count the votes into the §11.2 tally shape. Options with none appear as 0. */
export function tallyOf(session: Session, votes: Vote[]): Tally {
  const counts: TallyEntry[] = session.options.map((option) => ({
    optionId: option.id,
    count: 0,
    regions: option.regions.map((region) => ({ regionId: region.id, count: 0 })),
  }));
  const byOption = new Map(counts.map((entry) => [entry.optionId, entry]));

  for (const vote of votes) {
    const entry = byOption.get(vote.optionId);
    if (!entry) continue;
    entry.count += 1;
    if (vote.regionId) {
      const region = entry.regions.find((one) => one.regionId === vote.regionId);
      if (region) region.count += 1;
    }
  }

  const reasons = votes
    .filter((vote) => vote.reason)
    .sort((a, b) => b.at - a.at)
    .slice(0, REASONS_RETURNED)
    .map((vote) => ({
      name: vote.name,
      reason: vote.reason as string,
      optionId: vote.optionId,
    }));

  return {
    counts,
    total: votes.filter((vote) => byOption.has(vote.optionId)).length,
    reasons,
    closed: session.closedAt !== null,
  };
}

export async function tally(session: Session): Promise<Tally> {
  return tallyOf(session, await allVotes(session.id));
}

/** A weak ETag over the tally, so an unchanged poll costs a 304 (§9.7). */
export function tallyEtag(value: Tally): string {
  const digest = createHash('sha1')
    .update(JSON.stringify(value))
    .digest('base64url')
    .slice(0, 22);
  return `W/"${digest}"`;
}

export type Standing = {
  leaderId: string | null;
  leaderCount: number;
  runnerUpCount: number;
  tie: boolean;
  total: number;
};

/** Who is ahead, by how much — the one piece of arithmetic the verdict needs. */
export function standing(value: Tally): Standing {
  const sorted = [...value.counts].sort((a, b) => b.count - a.count);
  const top = sorted[0];
  const second = sorted[1];
  if (!top || top.count === 0) {
    return { leaderId: null, leaderCount: 0, runnerUpCount: 0, tie: false, total: value.total };
  }
  const tie = Boolean(second && second.count === top.count);
  return {
    leaderId: tie ? null : top.optionId,
    leaderCount: top.count,
    runnerUpCount: second?.count ?? 0,
    tie,
    total: value.total,
  };
}
