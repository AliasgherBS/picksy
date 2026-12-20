/**
 * The one place API errors are shaped (§11.2): `{ error: { code, message } }`
 * with a message safe to show a person. Server-only.
 *
 * Plain web `Response`, not `NextResponse`: this module is reached from
 * `lib/ratelimit.ts`, which the unit tests import directly under Node's type
 * stripping, where `next/server` does not resolve. Route handlers are free to
 * return either.
 */
import type { ApiError } from './types.ts';

function json(status: number, body: unknown, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...(headers ?? {}) },
  });
}

export function fail(
  status: number,
  code: string,
  message: string,
  headers?: HeadersInit,
): Response {
  return json(status, { error: { code, message } } satisfies ApiError, headers);
}

export function rateLimited(retryAfter: number): Response {
  return fail(429, 'rate_limited', 'That is a lot of requests. Give it a moment.', {
    'Retry-After': String(Math.max(1, Math.ceil(retryAfter))),
  });
}

export function notFound(): Response {
  return fail(404, 'not_found', 'That link does not exist.');
}

export function gone(): Response {
  return fail(410, 'expired', 'This link has expired');
}

export function forbidden(): Response {
  return fail(403, 'forbidden', 'That is not yours to change.');
}

/**
 * Is this request coming from Picksy's own pages?
 *
 * A public link with real model keys behind it is a standing invitation to a
 * scripted loop, and per-IP limits only slow one down. The useful part is
 * that a *missing* Origin fails: `curl` sends none, so this refuses the
 * cheapest kind of abuse outright. It is not authentication — anyone can set
 * a header on purpose — it is a wall against casual scripting and other
 * sites, which is the shape the problem actually has (DECISIONS.md D36).
 *
 * POST only. Browsers do not send `Origin` on an ordinary page visit, so
 * putting this on a GET would lock people out of their own share links.
 */
export function sameSite(request: Request): boolean {
  // Cheap early out where the browser tells us directly. Absent on older
  // clients, so the Origin comparison behind it does the real work.
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;

  const origin = request.headers.get('origin');
  // Behind Vercel's proxy `host` is not always the public hostname, so the
  // forwarded one comes first; checking `host` alone rejects real traffic.
  const host =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function notSameSite(): Response {
  return fail(
    403,
    'not_same_site',
    'Requests have to come from the Picksy app itself.',
  );
}

/**
 * The caller's IP, for rate limiting only. Never stored, never logged
 * alongside content (§9.5).
 */
export function callerIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip') ?? '127.0.0.1';
}
