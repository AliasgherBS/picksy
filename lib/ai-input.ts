/**
 * The one place a URL arriving from the browser is checked before it is handed
 * to a vision model (§10.3, DECISIONS.md D5). Server-only.
 *
 * Two forms are allowed and no others: a `data:image/*` URL carrying the
 * 768 px copy the browser made, or a stored object this deployment put
 * somewhere. Anything else is a request to make the server fetch a URL of
 * somebody else's choosing, which is not a thing Picksy does.
 */
import { env } from './env.ts';

/** A 768 px JPEG is ~140 kB; this leaves room and still bounds the body. */
const MAX_DATA_URL_CHARS = 1_500_000;

export function imageInputOrNull(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const url = raw.trim();

  if (url.startsWith('data:image/')) {
    return url.length <= MAX_DATA_URL_CHARS ? url : null;
  }
  if (url.startsWith('/uploads/') || url.startsWith('/demo/')) {
    // Local storage: make it absolute so the provider can fetch it, and so a
    // model never receives a path it could resolve against something else.
    return `${env.siteUrl}${url}`;
  }
  if (/^https:\/\/[a-z0-9.-]+\.public\.blob\.vercel-storage\.com\//i.test(url)) {
    return url;
  }
  return null;
}

/**
 * What actually goes to a provider. `imageInputOrNull` makes a locally stored
 * photograph absolute so that *something* could fetch it, but on this machine
 * that something would have to reach `http://localhost:3000`, which no
 * provider can. So a local image is read off the disk and inlined instead; a
 * Blob URL and a data URL are already fine and come back untouched.
 */
export async function modelImage(url: string): Promise<string> {
  const localPrefix = `${env.siteUrl}/`;
  if (!url.startsWith(localPrefix)) return url;
  const path = url.slice(env.siteUrl.length);
  if (!path.startsWith('/uploads/') && !path.startsWith('/demo/')) return url;
  const { ogImageSrc } = await import('./og.ts');
  return (await ogImageSrc(path)) ?? url;
}
