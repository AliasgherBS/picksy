/**
 * Direct-to-Blob client upload (§9.1, §11.3). Browser only.
 *
 * Phone photographs routinely exceed the 4.5 MB function body cap, so the
 * browser PUTs them straight to Vercel Blob with a short-lived token. With no
 * Blob token configured the same function posts to `/api/upload/local`
 * instead, which writes under `public/uploads` (DECISIONS.md D0). Callers see
 * one shape either way.
 */
import { upload as blobUpload } from '@vercel/blob/client';
import { aiCopy, toWebFormat } from './downscale.ts';

import { ACCEPT_ATTRIBUTE, MAX_IMAGE_BYTES } from '../limits.ts';

export { MAX_IMAGE_BYTES };
export const ACCEPT = ACCEPT_ATTRIBUTE;

export type UploadMode = 'vercel-blob' | 'local';

export type Uploaded = {
  url: string;
  width: number;
  height: number;
  /** 768 px JPEG data URL, for vision calls only. Never stored. */
  aiUrl: string;
};

export class UploadError extends Error {}

function readableType(type: string): boolean {
  return /^image\/(jpeg|png|webp|heic|heif)$/.test(type);
}

/**
 * Check a file against the §11.3 limits before a byte leaves the device.
 * Returns an error message, or null when the file is fine.
 */
export function rejectReason(file: File): string | null {
  if (file.size > MAX_IMAGE_BYTES) return 'That photo is too large. Try another.';
  // Some Android pickers hand over an empty type for HEIC; trust the name then.
  const type = file.type || (/\.(heic|heif)$/i.test(file.name) ? 'image/heic' : '');
  if (!readableType(type)) return 'That is not a photo Picksy can read.';
  return null;
}

/**
 * Put one photograph where the vote page can load it from, and make the small
 * copy a vision call will use.
 */
export async function uploadImage(
  file: File,
  mode: UploadMode,
  signal?: AbortSignal,
): Promise<Uploaded> {
  const reason = rejectReason(file);
  if (reason) throw new UploadError(reason);

  const { file: web, size } = await toWebFormat(file);
  const small = await aiCopy(web);

  if (mode === 'vercel-blob') {
    const result = await blobUpload(`options/${crypto.randomUUID()}-${web.name}`, web, {
      access: 'public',
      handleUploadUrl: '/api/upload/token',
      contentType: web.type,
      abortSignal: signal,
    });
    return { url: result.url, width: size.width, height: size.height, aiUrl: small };
  }

  const body = new FormData();
  body.append('file', web, web.name);
  const response = await fetch('/api/upload/local', { method: 'POST', body, signal });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new UploadError(problem?.error?.message ?? 'That upload did not work.');
  }
  const { url } = (await response.json()) as { url: string };
  return { url, width: size.width, height: size.height, aiUrl: small };
}
