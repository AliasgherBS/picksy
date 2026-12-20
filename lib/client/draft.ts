/**
 * Compose draft, held in localStorage (§7.1 P9: "nothing lost"). Browser only.
 *
 * A draft is saved on every change so a refresh, a backgrounded tab or a
 * failed session create costs nothing. The 768 px vision copy is deliberately
 * *not* persisted — it is ~140 kB per option of data URL, and the AI routes
 * accept the stored URL instead (DECISIONS.md D8).
 */
import type { Region } from '../types.ts';
import type { Locale } from '../language.ts';

export type DraftOption = {
  /** Local only: the stored Option id is minted server-side at create. */
  localId: string;
  url: string;
  width: number;
  height: number;
  title: string;
  price: string;
  note: string;
  aiFilled: boolean;
  regions: Region[];
  /** 768 px JPEG data URL. Present only in the session that uploaded it. */
  aiUrl?: string;
  /** Set when an upload failed, so the thumbnail can show a retry chip. */
  failed?: string;
};

export type Draft = {
  version: 1;
  question: string;
  mode: 'friends' | 'shop';
  locale: Locale;
  options: DraftOption[];
  savedAt: number;
};

const KEY = 'picksy.draft.v1';
/** A draft older than this is stale enough to be noise. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function emptyDraft(): Draft {
  return {
    version: 1,
    question: '',
    mode: 'friends',
    locale: 'en',
    options: [],
    savedAt: Date.now(),
  };
}

export function saveDraft(draft: Draft): void {
  try {
    const slim: Draft = {
      ...draft,
      savedAt: Date.now(),
      options: draft.options.map(({ aiUrl: _aiUrl, ...rest }) => rest),
    };
    localStorage.setItem(KEY, JSON.stringify(slim));
  } catch {
    // A full or disabled localStorage must never block composing.
  }
}

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Draft;
    if (parsed?.version !== 1 || !Array.isArray(parsed.options)) return null;
    if (Date.now() - (parsed.savedAt ?? 0) > MAX_AGE_MS) return null;
    if (parsed.options.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

/* --- the sessions this browser has made (§7.3) ------------------------- */

export type OwnedSession = { id: string; ownerKey: string; question: string; at: number };

const OWNED = 'picksy.owned.v1';

export function rememberOwned(entry: OwnedSession): void {
  try {
    const all = listOwned().filter((one) => one.id !== entry.id);
    localStorage.setItem(OWNED, JSON.stringify([entry, ...all].slice(0, 20)));
  } catch {
    /* ignore */
  }
}

export function listOwned(): OwnedSession[] {
  try {
    const raw = localStorage.getItem(OWNED);
    const parsed = raw ? (JSON.parse(raw) as OwnedSession[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function ownerKeyFor(id: string): string | null {
  return listOwned().find((one) => one.id === id)?.ownerKey ?? null;
}
