/**
 * A friendly pre-filled nickname for the chooser (§7.2 C4). Browser only.
 *
 * The field is optional and editable; this only means the box is never empty
 * and staring at someone who has ten seconds of attention. Nothing here is
 * stored or derived from the person.
 */
const NAMES = [
  'A cousin',
  'A friend',
  'Someone with taste',
  'The quiet one',
  'Bari behen',
  'Chhota bhai',
  'A neighbour',
  'The one who always knows',
  'A well-wisher',
  'Khala',
  'A colleague',
  'The second opinion',
];

export function friendlyName(): string {
  return NAMES[Math.floor(Math.random() * NAMES.length)]!;
}
