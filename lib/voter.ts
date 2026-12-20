/**
 * The `voterId` cookie (§9.6): first-party, HttpOnly, site-scoped, 30 days.
 * Server-only.
 *
 * Picksy mints it on the first *vote*, not on the first visit, so someone who
 * only looks at a link is never given an identifier. See DECISIONS.md D9.
 */
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { env } from './env.ts';
import { isId, newVoterId } from './ids.ts';

export const VOTER_COOKIE = 'picksy_voter';
const MAX_AGE = 30 * 24 * 60 * 60;

/** The caller's existing voter id, or null. Safe in a server component. */
export async function currentVoterId(): Promise<string | null> {
  const jar = await cookies();
  const value = jar.get(VOTER_COOKIE)?.value ?? null;
  return isId('voter', value) ? value : null;
}

/** The same, from a route handler's request. */
export function voterIdFrom(request: Request): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === VOTER_COOKIE) {
      const value = decodeURIComponent(rest.join('='));
      return isId('voter', value) ? value : null;
    }
  }
  return null;
}

export function mintVoterId(): string {
  return newVoterId();
}

export function attachVoterCookie<T>(
  response: NextResponse<T>,
  voterId: string,
): NextResponse<T> {
  response.cookies.set({
    name: VOTER_COOKIE,
    value: voterId,
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
    maxAge: MAX_AGE,
  });
  return response;
}
