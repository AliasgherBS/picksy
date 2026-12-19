/**
 * POST /api/upload/token — the server half of a Vercel Blob client upload
 * (§11.2). Issues a short-lived token scoped to the §11.3 size and type
 * limits. Never logs the token.
 */
import { NextResponse } from 'next/server';
import { issueClientToken } from '@/lib/blob.ts';
import { env } from '@/lib/env.ts';
import { fail, rateLimited } from '@/lib/http.ts';
import { limitRequest } from '@/lib/ratelimit.ts';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const limit = await limitRequest(request);
  if (!limit.ok) return rateLimited(limit.retryAfter);

  if (env.blobMode !== 'vercel-blob') {
    return fail(
      501,
      'blob_not_configured',
      'Uploads are going to local storage on this deployment.',
    );
  }

  try {
    const body = await request.json();
    const result = await issueClientToken(body, request);
    return NextResponse.json(result);
  } catch {
    return fail(400, 'upload_token_failed', 'That upload could not be started.');
  }
}
