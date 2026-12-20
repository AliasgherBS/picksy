/**
 * Session lifecycle: create, read, close, delete, expiry (§9.3–9.5).
 * Server-only. One Redis JSON document per session, key `session:{id}`.
 */
import { z } from 'zod';
import {
  newOptionId,
  newOwnerKey,
  newRegionId,
  newSessionId,
} from './ids.ts';
import { SESSION_TTL_SECONDS, keys, store } from './redis.ts';
import { deleteObjects } from './blob.ts';
import { MAX_OPTIONS, MIN_OPTIONS } from './limits.ts';
import type { Option, PublicSession, Session } from './types.ts';

export { MAX_OPTIONS, MIN_OPTIONS } from './limits.ts';
/** §9.5: 30 days. */
export const RETENTION_MS = SESSION_TTL_SECONDS * 1000;

/**
 * A URL Picksy is willing to render an option from: a stored Blob object, a
 * path under this deployment's own local upload folder, or one of the
 * committed demo photographs. Nothing else — an option URL ends up in an
 * `<img>` on a page other people open.
 */
const storedUrl = z
  .string()
  .trim()
  .min(1)
  .max(600)
  .refine(
    (value) =>
      value.startsWith('/uploads/') ||
      value.startsWith('/demo/') ||
      /^https:\/\//.test(value),
    'An option needs a stored image.',
  );

const regionInput = z.object({
  label: z.string().trim().max(40).nullish(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0.002).max(1),
  h: z.number().min(0.002).max(1),
  source: z.enum(['picker', 'ai']).default('picker'),
});

const optionInput = z.object({
  index: z.number().int().min(0).max(MAX_OPTIONS - 1),
  url: storedUrl,
  width: z.number().int().min(0).max(20000),
  height: z.number().int().min(0).max(20000),
  title: z.string().trim().max(60).nullish(),
  price: z.string().trim().max(24).nullish(),
  note: z.string().trim().max(120).nullish(),
  aiFilled: z.boolean().default(false),
  regions: z.array(regionInput).max(12).default([]),
});

export const createInput = z.object({
  question: z.string().trim().min(1).max(90).default('Which one?'),
  mode: z.enum(['friends', 'shop']).default('friends'),
  locale: z.enum(['en', 'ur']).default('en'),
  options: z.array(optionInput).min(MIN_OPTIONS).max(MAX_OPTIONS),
});

export type CreateInput = z.input<typeof createInput>;

function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function createSession(
  input: z.output<typeof createInput>,
): Promise<Session> {
  const createdAt = Date.now();
  const options: Option[] = [...input.options]
    .sort((a, b) => a.index - b.index)
    .map((option, index) => ({
      id: newOptionId(),
      index,
      url: option.url,
      width: option.width,
      height: option.height,
      title: blankToNull(option.title),
      price: blankToNull(option.price),
      note: blankToNull(option.note),
      aiFilled: option.aiFilled,
      regions: option.regions.map((region) => ({
        id: newRegionId(),
        label: blankToNull(region.label),
        x: region.x,
        y: region.y,
        w: region.w,
        h: region.h,
        source: region.source,
      })),
    }));

  const session: Session = {
    id: newSessionId(),
    ownerKey: newOwnerKey(),
    question: input.question,
    mode: input.mode,
    createdAt,
    closedAt: null,
    expiresAt: createdAt + RETENTION_MS,
    options,
    locale: input.locale,
  };

  await store().setJSON(keys.session(session.id), session, SESSION_TTL_SECONDS);
  return session;
}

/** Write a session built elsewhere — the demo seed (§W20) is the only caller. */
export async function putSession(session: Session): Promise<void> {
  await store().setJSON(keys.session(session.id), session, SESSION_TTL_SECONDS);
}

export type ReadResult =
  | { status: 'ok'; session: Session }
  | { status: 'missing' }
  | { status: 'expired' };

export async function readSession(id: string): Promise<ReadResult> {
  const session = await store().getJSON<Session>(keys.session(id));
  if (!session) return { status: 'missing' };
  if (session.expiresAt <= Date.now()) return { status: 'expired' };
  return { status: 'ok', session };
}

/** The session as a chooser may see it: `ownerKey` removed (§9.6). */
export function publicSession(session: Session): PublicSession {
  const { ownerKey: _ownerKey, ...rest } = session;
  return rest;
}

/** Constant-time-ish comparison; these are low-value secrets but free to do. */
export function isOwner(session: Session, ownerKey: string | null): boolean {
  if (!ownerKey || ownerKey.length !== session.ownerKey.length) return false;
  let same = 0;
  for (let i = 0; i < ownerKey.length; i += 1) {
    same |= ownerKey.charCodeAt(i) ^ session.ownerKey.charCodeAt(i);
  }
  return same === 0;
}

export async function closeSession(session: Session): Promise<Session> {
  const closed: Session = { ...session, closedAt: Date.now() };
  const ttl = Math.max(
    60,
    Math.floor((closed.expiresAt - Date.now()) / 1000),
  );
  await store().setJSON(keys.session(closed.id), closed, ttl);
  return closed;
}

/** Remove both Redis keys and the stored objects behind the options (§9.5). */
export async function deleteSession(session: Session): Promise<void> {
  await store().del(keys.session(session.id), keys.votes(session.id));
  await deleteObjects(session.options.map((option) => option.url));
}
