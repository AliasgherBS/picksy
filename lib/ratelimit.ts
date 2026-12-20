/**
 * Per-IP request window and the daily AI quota (§9.4, §11.3). Server-only.
 *
 * Two different shapes on purpose. A request over the per-IP window is an
 * error: it gets a 429 with `Retry-After`. A request over the AI quota is not
 * an error: the feature degrades to the manual path and the person is told
 * once, warmly (§10.3). Nothing here ever throws; a store that is down must
 * not take voting down with it.
 */
import { callerIp } from './http.ts';
import { keys, store } from './redis.ts';

/** §11.3: 60 requests per IP per minute. */
export const REQUESTS_PER_MINUTE = 60;
export const WINDOW_SECONDS = 60;
/** §11.3: 20 AI calls per IP per day. */
export const AI_CALLS_PER_DAY = 20;
const DAY_SECONDS = 24 * 60 * 60;

export type LimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfter: number };

function windowIndex(now: number): number {
  return Math.floor(now / (WINDOW_SECONDS * 1000));
}

function dayStamp(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** Count one request from this IP against the per-minute window. */
export async function limitIp(
  ip: string,
  now: number = Date.now(),
): Promise<LimitResult> {
  const index = windowIndex(now);
  try {
    const used = await store().incrWithTtl(keys.rate(ip, index), WINDOW_SECONDS);
    if (used > REQUESTS_PER_MINUTE) {
      const endsAt = (index + 1) * WINDOW_SECONDS * 1000;
      return { ok: false, retryAfter: Math.max(1, (endsAt - now) / 1000) };
    }
    return { ok: true, remaining: REQUESTS_PER_MINUTE - used };
  } catch {
    // A store that cannot count must not become a wall.
    return { ok: true, remaining: REQUESTS_PER_MINUTE };
  }
}

/** The same, reading the IP off the request. */
export async function limitRequest(request: Request): Promise<LimitResult> {
  return limitIp(callerIp(request));
}

/**
 * §11.3 counts AI calls per IP, which bounds what one person can do and not
 * what the deployment can spend. This is the other ceiling: every paid call
 * Picksy makes in a day, from everyone, deliberately set well below the
 * balance it is protecting (DECISIONS.md D38).
 */
export const PAID_CALLS_PER_DAY = 40;

/**
 * Count one paid call for the whole app. Unlike every other limiter here
 * this one fails CLOSED: if the store cannot be counted, the paid rung is
 * refused rather than let run unbounded. Nobody is stranded by that — the
 * free rungs and the manual path are both still there.
 */
export async function spendPaidCall(now: number = Date.now()): Promise<boolean> {
  try {
    const used = await store().incrWithTtl(
      keys.paidQuota(dayStamp(now)),
      DAY_SECONDS,
    );
    return used <= PAID_CALLS_PER_DAY;
  } catch {
    return false;
  }
}

export type QuotaResult = { allowed: boolean; used: number; left: number };

/**
 * Count one AI call against today's quota for this IP. `allowed: false` means
 * "fall back to the manual path", never "return an error".
 */
export async function spendAiCall(
  ip: string,
  now: number = Date.now(),
): Promise<QuotaResult> {
  try {
    const used = await store().incrWithTtl(
      keys.aiQuota(ip, dayStamp(now)),
      DAY_SECONDS,
    );
    return {
      allowed: used <= AI_CALLS_PER_DAY,
      used,
      left: Math.max(0, AI_CALLS_PER_DAY - used),
    };
  } catch {
    return { allowed: true, used: 0, left: AI_CALLS_PER_DAY };
  }
}
