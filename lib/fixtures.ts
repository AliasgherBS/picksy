/**
 * Canned AI responses for `PICKSY_FIXTURES=1` (§10.3). Server-only.
 *
 * Two jobs. One: UI work and the recorded demo cost nothing. Two: with no
 * `OPENAI_API_KEY` at all, this is what the app runs on, so every AI path
 * stays exercisable end to end on a laptop with no credentials
 * (DECISIONS.md D0).
 *
 * The fixtures are deliberately the §4 worked example, so a demo matches the
 * story the landing page tells.
 */
import type { DescribeOutput, RegionsOutput, StructureOutput } from './schemas.ts';

/** The one sentence the loop in §4 is built around. */
export const FIXTURE_TRANSCRIPT =
  'Option one is the green one, eighteen thousand. Option two is grey, twenty-two. I like the green.';

/* Deliberately not all clothes: the offline fixtures are the first thing a
   developer sees with no keys set, and they should not teach anyone that
   this is an app for choosing outfits (DECISIONS.md D57). */
const TITLES = [
  { title: 'Green, gold trim', price: '18,000', note: 'My favourite' },
  { title: 'Grey, plain', price: '22,000', note: null },
  { title: 'The blue one', price: '15,000', note: null },
  { title: 'Deep red', price: '19,000', note: null },
  { title: 'Black, simple', price: '12,000', note: null },
  { title: 'Cream, the big one', price: '26,000', note: null },
];

export function fixtureTranscript(): string {
  return FIXTURE_TRANSCRIPT;
}

export function fixtureStructure(optionCount: number): StructureOutput {
  return {
    question: 'Which one should we go with?',
    options: TITLES.slice(0, Math.max(0, Math.min(optionCount, TITLES.length))).map(
      (entry, index) => ({ index, ...entry }),
    ),
  };
}

/**
 * Describe is per-option and the route does not know which index it is for,
 * so the fixture is stable per URL rather than random: the same photograph
 * always gets the same answer, which is what a demo needs.
 */
export function fixtureDescribe(url: string): DescribeOutput {
  let hash = 0;
  for (let i = 0; i < url.length; i += 1) hash = (hash * 31 + url.charCodeAt(i)) >>> 0;
  const entry = TITLES[hash % TITLES.length]!;
  return { title: entry.title, note: entry.note };
}

/** Four items on a counter, two by two — the §5.1 example. */
export function fixtureRegions(): RegionsOutput {
  return {
    regions: [
      { label: 'first from the left', x: 0.07, y: 0.1, w: 0.4, h: 0.38 },
      { label: 'second from the left', x: 0.52, y: 0.1, w: 0.4, h: 0.38 },
      { label: 'third from the left', x: 0.07, y: 0.53, w: 0.4, h: 0.38 },
      { label: 'fourth from the left', x: 0.52, y: 0.53, w: 0.4, h: 0.38 },
    ],
  };
}
