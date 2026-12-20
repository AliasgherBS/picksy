/**
 * Canvas downscaling and HEIC handling (§10.3, §11.3). Browser only.
 *
 * Two jobs:
 *  - measure a photograph's natural size, which the Option record needs;
 *  - produce the small copy the vision model sees. §10.3 is firm that the
 *    model never receives the full-size image: 768 px on the long edge,
 *    always, and `detail: 'low'` at the other end.
 */

/** §10.3: the long edge of the copy sent to a model. */
export const AI_LONG_EDGE = 768;

export type Measured = { width: number; height: number };

export class ImageDecodeError extends Error {
  constructor(message = 'That photo could not be opened. Try a different one.') {
    super(message);
    this.name = 'ImageDecodeError';
  }
}

/**
 * Decode a file to a bitmap. `createImageBitmap` is what gives Picksy HEIC
 * support for free on the browsers that can decode it; where it cannot, this
 * throws and the caller asks for a different photo rather than failing late.
 */
async function decode(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    // Older Safari needs the <img> path.
    const url = URL.createObjectURL(file);
    try {
      const img = new globalThis.Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return await createImageBitmap(img);
    } catch {
      throw new ImageDecodeError();
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export async function measure(file: Blob): Promise<Measured> {
  const bitmap = await decode(file);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}

function fit(width: number, height: number, longEdge: number): Measured {
  const scale = Math.min(1, longEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function draw(bitmap: ImageBitmap, size: Measured): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ImageDecodeError();
  ctx.drawImage(bitmap, 0, 0, size.width, size.height);
  return canvas;
}

/**
 * The copy a vision call sees: JPEG, 768 px long edge, as a data URL.
 *
 * It travels in the request body rather than via a second Blob object, so a
 * session never leaves a small orphan copy behind. See DECISIONS.md D5.
 */
export async function aiCopy(file: Blob): Promise<string> {
  const bitmap = await decode(file);
  try {
    const canvas = draw(bitmap, fit(bitmap.width, bitmap.height, AI_LONG_EDGE));
    return canvas.toDataURL('image/jpeg', 0.72);
  } finally {
    bitmap.close();
  }
}

/**
 * Re-encode a photograph the browser can decode but a server might not serve
 * well — HEIC above all. Returns the original untouched when it is already a
 * web format, so the common path copies nothing.
 */
export async function toWebFormat(
  file: File,
): Promise<{ file: File; size: Measured }> {
  const alreadyWeb = /^image\/(jpeg|png|webp)$/.test(file.type);
  const bitmap = await decode(file);
  const natural = { width: bitmap.width, height: bitmap.height };

  if (alreadyWeb) {
    bitmap.close();
    return { file, size: natural };
  }

  try {
    const canvas = draw(bitmap, natural);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    );
    if (!blob) throw new ImageDecodeError();
    const renamed = file.name.replace(/\.(heic|heif)$/i, '') + '.jpg';
    return {
      file: new File([blob], renamed, { type: 'image/jpeg' }),
      size: natural,
    };
  } finally {
    bitmap.close();
  }
}
