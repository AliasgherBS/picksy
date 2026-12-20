/**
 * zod schemas for every AI output (§10.4). Server-only.
 *
 * Rule 1 of §10.4: model output is parsed through zod and rejected if it does
 * not match. Nothing is ever `JSON.parse`d straight into state. These schemas
 * are therefore written to be *hostile* — every string has a ceiling, every
 * number a range, every array a maximum — because a transcript and the text
 * inside a photograph are untrusted input and the model repeats them.
 */
import { z } from 'zod';
import { MAX_OPTIONS } from './session.ts';

/** Matches the §9.3 ceilings so a model can never widen a stored field. */
const title = z.string().trim().max(60).nullable();
const price = z.string().trim().max(24).nullable();
const note = z.string().trim().max(120).nullable();

/** Stage B — Structure: one utterance to per-option fields, bound by index. */
export const structureSchema = z.object({
  question: z.string().trim().max(90).nullable(),
  options: z
    .array(
      z.object({
        index: z.number().int().min(0).max(MAX_OPTIONS - 1),
        title,
        price,
        note,
      }),
    )
    .max(MAX_OPTIONS),
});

export type StructureOutput = z.output<typeof structureSchema>;

/** Stage C — Describe: fill one untitled option from its photograph. */
export const describeSchema = z.object({ title, note });

export type DescribeOutput = z.output<typeof describeSchema>;

/** Stage D — Suggest regions: normalised boxes, origin top-left. */
export const regionsSchema = z.object({
  regions: z
    .array(
      z.object({
        label: z.string().trim().max(40).nullable(),
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        w: z.number().min(0.02).max(1),
        h: z.number().min(0.02).max(1),
      }),
    )
    .max(8),
});

export type RegionsOutput = z.output<typeof regionsSchema>;

/**
 * Drop any box that leaves the frame. A model that returns `x: 0.9, w: 0.4`
 * is not wrong enough to throw the whole answer away, but that one box is
 * nonsense and nonsense must not reach the editor.
 */
export function insideTheFrame(regions: RegionsOutput['regions']) {
  return regions.filter(
    (region) => region.x + region.w <= 1.001 && region.y + region.h <= 1.001,
  );
}

export const STAGE_SCHEMAS = {
  structure: structureSchema,
  describe: describeSchema,
  regions: regionsSchema,
} as const;
