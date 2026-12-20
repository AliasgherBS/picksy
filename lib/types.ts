/**
 * Shared types. The three stored shapes below are §9.3 of PLAN.md verbatim.
 */

export type Session = {
  id: string;              // 10-char nanoid, URL-safe, lowercase
  ownerKey: string;        // 24-char secret; grants close and delete
  question: string;        // default "Which one?"
  mode: 'friends' | 'shop';
  createdAt: number;       // epoch ms
  closedAt: number | null;
  expiresAt: number;       // createdAt + retention
  options: Option[];
  locale: 'en' | 'ur';     // the picker's compose language, a hint only
};

export type Option = {
  id: string;              // 6-char nanoid
  index: number;           // 0-based display order
  url: string;             // Vercel Blob public URL
  width: number;
  height: number;
  title: string | null;
  price: string | null;    // free text, e.g. "18,000" — never a number
  note: string | null;
  aiFilled: boolean;       // true if title or note came from the model
  regions: Region[];       // empty for a single-item photo
};

export type Region = {
  id: string;              // 4-char nanoid
  label: string | null;
  // normalised 0..1 relative to the image, origin top-left
  x: number; y: number; w: number; h: number;
  source: 'picker' | 'ai';
};

export type Vote = {
  voterId: string;         // cookie-backed, 16-char nanoid
  name: string | null;
  optionId: string;
  regionId: string | null;
  reason: string | null;   // max 120 chars
  at: number;
};

/** A session as sent to a chooser: `ownerKey` removed. */
export type PublicSession = Omit<Session, 'ownerKey'>;

/** One line of the live tally. */
export type TallyEntry = {
  optionId: string;
  count: number;
  regions: { regionId: string; count: number }[];
};

export type Tally = {
  counts: TallyEntry[];
  total: number;
  reasons: { name: string | null; reason: string; optionId: string }[];
  closed: boolean;
};

/** Every API error in Picksy has this shape (§11.2). */
export type ApiError = { error: { code: string; message: string } };
