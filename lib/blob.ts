/**
 * Vercel Blob helpers: client-upload token issuance and the retention sweep
 * (§9.1, §9.5, §11.2). Server-only.
 *
 * When `BLOB_READ_WRITE_TOKEN` is absent the module reports `mode: 'local'`
 * and the browser is told to POST the file to `/api/upload/local` instead,
 * which writes it under `public/uploads`. Same interface either way, so no
 * calling code knows the difference (DECISIONS.md D0).
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { handleUpload } from '@vercel/blob/client';
import { del, list } from '@vercel/blob';
import { env } from './env.ts';

/** §11.3: 8 MB per image. */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
/** §11.3: jpeg, png, webp, heic. */
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;

export type UploadPlan =
  | { mode: 'vercel-blob'; handleUploadUrl: string }
  | { mode: 'local'; uploadUrl: string };

/** What the browser needs in order to put a file somewhere. */
export function uploadPlan(): UploadPlan {
  return env.blobMode === 'vercel-blob'
    ? { mode: 'vercel-blob', handleUploadUrl: '/api/upload/token' }
    : { mode: 'local', uploadUrl: '/api/upload/local' };
}

export function isAllowedImageType(type: string): boolean {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type);
}

/**
 * The server half of a Vercel Blob client upload. Called only when a Blob
 * token is configured.
 */
export async function issueClientToken(
  body: unknown,
  request: Request,
): Promise<unknown> {
  return handleUpload({
    body: body as Parameters<typeof handleUpload>[0]['body'],
    request,
    onBeforeGenerateToken: async () => ({
      allowedContentTypes: [...ALLOWED_IMAGE_TYPES],
      maximumSizeInBytes: MAX_IMAGE_BYTES,
      addRandomSuffix: true,
      // §9.5: the sweep deletes these, but a cache lifetime bounds the damage
      // if a sweep is ever missed.
      cacheControlMaxAge: 60 * 60 * 24 * 30,
    }),
    onUploadCompleted: async () => {
      // Nothing to do: the pathname is carried by the client into the session.
    },
  });
}

/* ------------------------------------------------------------------ */
/* Local fallback storage                                              */
/* ------------------------------------------------------------------ */

const LOCAL_DIR = path.join(process.cwd(), 'public', 'uploads');

/** Write a file to `public/uploads` and return the path it is served at. */
export async function writeLocalUpload(
  name: string,
  bytes: ArrayBuffer | Uint8Array,
): Promise<string> {
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'upload';
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(
    path.join(LOCAL_DIR, safe),
    Buffer.from(bytes as ArrayBuffer),
  );
  return `/uploads/${safe}`;
}

/** True for a URL this build is responsible for deleting. */
function isLocalUrl(url: string): boolean {
  return url.startsWith('/uploads/');
}

/**
 * Delete the stored objects behind a set of option URLs. Never throws: a
 * session delete must succeed even if an object has already gone.
 */
export async function deleteObjects(urls: string[]): Promise<void> {
  const local = urls.filter(isLocalUrl);
  const remote = urls.filter((url) => !isLocalUrl(url));

  await Promise.all(
    local.map(async (url) => {
      try {
        await fs.rm(path.join(LOCAL_DIR, path.basename(url)), { force: true });
      } catch {
        /* already gone */
      }
    }),
  );

  if (remote.length && env.blobMode === 'vercel-blob') {
    try {
      await del(remote, { token: env.blobToken });
    } catch {
      /* already gone */
    }
  }
}

/**
 * Objects older than the retention window, for the daily sweep (§9.5).
 * Returns the URLs it deleted.
 */
export async function sweepExpiredObjects(olderThanMs: number): Promise<string[]> {
  const cutoff = Date.now() - olderThanMs;
  const removed: string[] = [];

  if (env.blobMode === 'vercel-blob') {
    let cursor: string | undefined;
    do {
      const page = await list({ cursor, limit: 500, token: env.blobToken });
      for (const item of page.blobs) {
        if (new Date(item.uploadedAt).getTime() < cutoff) removed.push(item.url);
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    if (removed.length) await del(removed, { token: env.blobToken });
    return removed;
  }

  try {
    for (const name of await fs.readdir(LOCAL_DIR)) {
      const full = path.join(LOCAL_DIR, name);
      const stat = await fs.stat(full);
      if (stat.mtimeMs < cutoff) {
        await fs.rm(full, { force: true });
        removed.push(`/uploads/${name}`);
      }
    }
  } catch {
    /* no uploads directory yet */
  }
  return removed;
}
