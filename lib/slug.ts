/**
 * Human-readable session links (§9.3, DECISIONS.md D50).
 *
 * A link like `/s/4j768b24jm` tells the person receiving it nothing, and a
 * bare id in a WhatsApp message looks like something you should not tap.
 * So the shareable link carries a slug made from the question and the
 * option names: `/s/which-one-for-the-mehndi-4j768b24jm`.
 *
 * The id is still the only thing that identifies the session. The slug is
 * decoration in front of it, which means it can never collide, never needs
 * to be unique, and can change without breaking a link that is already out
 * in the world. `resolveSessionId` throws the decoration away.
 *
 * Browser-safe: no server-only imports, so the compose screen and the share
 * sheet can build the same link the server does.
 */
import { SESSION_ID_LENGTH, isId } from './ids.ts';

/** Longest slug we put in front of an id, in characters. */
const MAX_SLUG = 40;

/**
 * Words that carry no meaning in a link. Dropping them is what turns
 * "which-one-should-i-order-for-the-shop" into "order-for-the-shop".
 */
const SKIP = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'of', 'for', 'to', 'in', 'on', 'at',
  'is', 'it', 'be', 'do', 'does', 'should', 'would', 'could', 'shall', 'will',
  'can', 'i', 'me', 'my', 'we', 'us', 'our', 'you', 'your', 'this', 'that',
  'these', 'those', 'one', 'ones', 'which', 'what', 'who', 'whom', 'how',
  'am', 'are', 'was', 'were', 'go', 'get', 'with', 'from', 'by', 'as', 'so',
]);

/**
 * Strip a string to lowercase words joined by hyphens. Anything that is not
 * a Latin letter or a digit becomes a separator, which means a question
 * written in Urdu slugs to nothing — that is deliberate, and the caller
 * falls back to a plain id rather than percent-encoding a line of Nastaliq
 * into a link nobody can read or retype.
 */
function words(value: string): string[] {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * Build the readable part of a link from what the session is about.
 *
 * The question leads, because that is what the person is being asked. If
 * the question is missing or slugs to nothing, the option names stand in,
 * so a session of belt photographs still reads `/s/brown-belt-black-belt-…`.
 * Returns an empty string when there is nothing usable, and the link is
 * then just the id.
 */
export function slugFor(
  question: string | null | undefined,
  optionTitles: readonly (string | null | undefined)[] = [],
): string {
  const fromQuestion = words(question ?? '').filter((word) => !SKIP.has(word));
  const fromOptions = optionTitles
    .flatMap((title) => words(title ?? ''))
    .filter((word) => !SKIP.has(word));

  const seen = new Set<string>();
  const picked: string[] = [];
  for (const word of [...fromQuestion, ...fromOptions]) {
    if (seen.has(word)) continue;
    seen.add(word);
    // +1 for the hyphen that would join it.
    const length = picked.join('-').length + (picked.length ? 1 : 0) + word.length;
    if (length > MAX_SLUG) break;
    picked.push(word);
  }

  return picked.join('-');
}

/** The path to a session, readable where it can be. */
export function sessionPath(
  id: string,
  question?: string | null,
  optionTitles: readonly (string | null | undefined)[] = [],
): string {
  const slug = slugFor(question, optionTitles);
  return slug ? `/s/${slug}-${id}` : `/s/${id}`;
}

/**
 * Pull the session id back out of a path segment, whether it arrived as a
 * bare id or with a slug in front of it. Returns null if the segment does
 * not end in something shaped like a session id, so junk costs no round
 * trip to the store.
 */
export function resolveSessionId(segment: string): string | null {
  // `isId` narrows to `string`, which would leave the else branch of an
  // early return typed `never`, so ask the question without branching on it.
  const whole: string = segment;
  if (isId('session', whole)) return whole;

  const candidate: string = segment.slice(-SESSION_ID_LENGTH);
  const boundary = segment.charAt(segment.length - SESSION_ID_LENGTH - 1);
  if (boundary !== '-') return null;
  return isId('session', candidate) ? candidate : null;
}
