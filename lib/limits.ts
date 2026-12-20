/**
 * The §11.3 service limits, as plain numbers with no imports.
 *
 * Both sides need these: the browser enforces them before a byte leaves the
 * device, and the server enforces them again because the browser is not to be
 * trusted. Keeping one copy is what stops the two drifting apart. Browser-safe
 * by construction — it imports nothing.
 */

/** 8 MB per image. */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/** 2 MB of audio, which is comfortably more than 60 s of Opus. */
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024;

/** 60 s of recording, with a countdown from 50 s. */
export const MAX_RECORDING_MS = 60_000;
export const COUNTDOWN_FROM_MS = 50_000;

/** 2 to 6 options per session. */
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

/** 120 characters of reason, 500 votes per session. */
export const MAX_REASON = 120;
export const MAX_VOTES = 500;

/** jpeg, png, webp, heic. */
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;

export const ACCEPT_ATTRIBUTE = ALLOWED_IMAGE_TYPES.join(',');
