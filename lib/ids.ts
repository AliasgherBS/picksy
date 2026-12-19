/**
 * nanoid alphabets and lengths (§9.3, §9.6).
 *
 * Browser-safe: this module is on the short list `components/` and
 * `lib/client/` are allowed to import.
 */
import { customAlphabet } from 'nanoid';

/** Lowercase and digits only: session ids appear in URLs people retype. */
const URL_SAFE = '0123456789abcdefghijklmnopqrstuvwxyz';
/** Mixed case for secrets, which are never retyped by hand. */
const SECRET =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export const SESSION_ID_LENGTH = 10;
export const OWNER_KEY_LENGTH = 24;
export const OPTION_ID_LENGTH = 6;
export const REGION_ID_LENGTH = 4;
export const VOTER_ID_LENGTH = 16;

export const newSessionId = customAlphabet(URL_SAFE, SESSION_ID_LENGTH);
export const newOwnerKey = customAlphabet(SECRET, OWNER_KEY_LENGTH);
export const newOptionId = customAlphabet(URL_SAFE, OPTION_ID_LENGTH);
export const newRegionId = customAlphabet(URL_SAFE, REGION_ID_LENGTH);
export const newVoterId = customAlphabet(SECRET, VOTER_ID_LENGTH);

const ID_SHAPES: Record<string, RegExp> = {
  session: new RegExp(`^[${URL_SAFE}]{${SESSION_ID_LENGTH}}$`),
  ownerKey: new RegExp(`^[${SECRET}]{${OWNER_KEY_LENGTH}}$`),
  option: new RegExp(`^[${URL_SAFE}]{${OPTION_ID_LENGTH}}$`),
  region: new RegExp(`^[${URL_SAFE}]{${REGION_ID_LENGTH}}$`),
  voter: new RegExp(`^[${SECRET}]{${VOTER_ID_LENGTH}}$`),
};

/**
 * True if `value` is shaped like an id of this kind. Used to reject junk
 * before it reaches the store, so a bad path segment costs no round trip.
 */
export function isId(
  kind: keyof typeof ID_SHAPES | string,
  value: unknown,
): value is string {
  const shape = ID_SHAPES[kind];
  return typeof value === 'string' && !!shape && shape.test(value);
}
