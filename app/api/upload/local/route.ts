/**
 * POST /api/upload/local — the no-credentials fallback for image upload
 * (DECISIONS.md D0). Accepts one multipart file and writes it under
 * `public/uploads`. Refuses to run when a real Blob token exists, so a
 * configured deployment can never quietly fall back to the local disk.
 */
import { NextResponse } from 'next/server';
import {
  MAX_IMAGE_BYTES,
  isAllowedImageType,
  writeLocalUpload,
} from '@/lib/blob.ts';
import { env } from '@/lib/env.ts';
import { fail, notSameSite, rateLimited, sameSite } from '@/lib/http.ts';
import { limitRequest } from '@/lib/ratelimit.ts';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!sameSite(request)) return notSameSite();

  const limit = await limitRequest(request);
  if (!limit.ok) return rateLimited(limit.retryAfter);

  if (env.blobMode !== 'local') {
    return fail(501, 'local_upload_disabled', 'This deployment uploads to Blob.');
  }
  // A deployed app has no writable disk, so say so plainly rather than
  // letting the write fail with a 500 nobody can read.
  if (env.isProduction) {
    return fail(
      501,
      'blob_not_configured',
      'This deployment has no image storage. Set BLOB_READ_WRITE_TOKEN.',
    );
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) {
    return fail(400, 'no_file', 'No photo arrived.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return fail(413, 'too_big', 'That photo is too large. Try another.');
  }
  if (!isAllowedImageType(file.type)) {
    return fail(415, 'bad_type', 'That is not a photo Picksy can read.');
  }

  const stamped = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name}`;
  const url = await writeLocalUpload(stamped, await file.arrayBuffer());
  return NextResponse.json({ url });
}
