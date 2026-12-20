/**
 * POST /api/session — create (§11.2). Returns `201 { id, ownerKey, url }`.
 * The ownerKey is returned exactly once, to the browser that created the
 * session, and is never rendered in a shared artefact (§9.6).
 */
import { NextResponse } from 'next/server';
import { createInput, createSession } from '@/lib/session.ts';
import { env } from '@/lib/env.ts';
import { fail, notSameSite, rateLimited, sameSite } from '@/lib/http.ts';
import { limitRequest } from '@/lib/ratelimit.ts';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!sameSite(request)) return notSameSite();

  const limit = await limitRequest(request);
  if (!limit.ok) return rateLimited(limit.retryAfter);

  const body = await request.json().catch(() => null);
  const parsed = createInput.safeParse(body);
  if (!parsed.success) {
    const tooFew = parsed.error.issues.some(
      (issue) => issue.path[0] === 'options' && issue.code === 'too_small',
    );
    const tooMany = parsed.error.issues.some(
      (issue) => issue.path[0] === 'options' && issue.code === 'too_big',
    );
    return fail(
      400,
      'bad_session',
      tooFew
        ? 'Add at least two options'
        : tooMany
          ? 'Six options is the limit'
          : 'That did not work. Try again.',
    );
  }

  const session = await createSession(parsed.data);
  // §9.5: session ids and timings only, never content.
  console.info(`picksy session created ${session.id} options=${session.options.length}`);

  return NextResponse.json(
    {
      id: session.id,
      ownerKey: session.ownerKey,
      url: `${env.siteUrl}/s/${session.id}`,
    },
    { status: 201 },
  );
}
