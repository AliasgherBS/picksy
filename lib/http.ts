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
 * The caller's IP, for rate limiting only. Never stored, never logged
 * alongside content (§9.5).
 */
export function callerIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip') ?? '127.0.0.1';
}
