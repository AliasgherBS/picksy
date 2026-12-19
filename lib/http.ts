/**
 * The one place API errors are shaped (§11.2): `{ error: { code, message } }`
 * with a message safe to show a person. Server-only.
 */
import { NextResponse } from 'next/server';
import type { ApiError } from './types.ts';

export function fail(
  status: number,
  code: string,
  message: string,
  headers?: HeadersInit,
): NextResponse<ApiError> {
  return NextResponse.json({ error: { code, message } }, { status, headers });
}

export function rateLimited(retryAfter: number): NextResponse<ApiError> {
  return fail(
    429,
    'rate_limited',
    'That is a lot of requests. Give it a moment.',
    { 'Retry-After': String(Math.max(1, Math.ceil(retryAfter))) },
  );
}

export function notFound(): NextResponse<ApiError> {
  return fail(404, 'not_found', 'That link does not exist.');
}

export function gone(): NextResponse<ApiError> {
  return fail(410, 'expired', 'This link has expired');
}

export function forbidden(): NextResponse<ApiError> {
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
