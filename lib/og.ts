/**
 * Turning a stored image URL into something `ImageResponse` can draw
 * (§11.4). Server-only.
 *
 * Satori fetches absolute URLs but has no notion of this app's own routes, so
 * a locally stored photograph is read off the disk and inlined. In the
 * deployed configuration the URLs are absolute Blob URLs and come back
 * untouched.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

function mimeOf(path: string): string {
  const dot = path.lastIndexOf('.');
  return MIME[path.slice(dot).toLowerCase()] ?? 'image/png';
}

/**
 * `null` when the file cannot be read, so one missing photograph costs a tile
 * and not the whole preview.
 */
export async function ogImageSrc(url: string): Promise<string | null> {
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('data:')) return url;
  if (!url.startsWith('/uploads/') && !url.startsWith('/demo/')) return null;

  // `url` is a stored path this app wrote, not caller input: it reached the
  // session only through `storedUrl` in lib/session.ts.
  const safe = url.split('/').filter((part) => part && part !== '..');
  try {
    const data = await readFile(join(process.cwd(), 'public', ...safe), 'base64');
    return `data:${mimeOf(url)};base64,${data}`;
  } catch {
    return null;
  }
}

/** 2×2, 1×2, 1×3 or 2×3 — whichever suits the count (§11.4). */
export function gridShape(count: number): { columns: number; rows: number } {
  if (count <= 1) return { columns: 1, rows: 1 };
  if (count === 2) return { columns: 2, rows: 1 };
  if (count === 3) return { columns: 3, rows: 1 };
  if (count === 4) return { columns: 2, rows: 2 };
  return { columns: 3, rows: 2 };
}
