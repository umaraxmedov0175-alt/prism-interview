import { z } from 'zod';

// What we ask the model for. Weights, question text, transcripts and the overall
// score are filled in by code, so the model can neither omit nor invent them.
const score = z.coerce.number().transform((n) => Math.min(5, Math.max(1, Math.round(n))));
const strings = (max: number) =>
  z.array(z.string()).transform((items) =>
    items
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, max)
  );

export const AiReportSchema = z.object({
  rubricScores: z
    .array(z.object({ dimension: z.string().min(1), score, evidenceQuote: z.string().default('') }))
    .min(1),
  perQuestion: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answerTurns: z.array(z.coerce.number().int()).default([]),
        score,
        whatWorked: strings(2).default([]),
        whatWasMissing: strings(3).default([]),
        improvedStructureOutline: strings(6).default([]),
      })
    )
    .min(1),
  contentMetrics: z.object({
    starCompletenessPct: z.coerce
      .number()
      .transform((n) => Math.min(100, Math.max(0, Math.round(n)))),
    specificityRating: z.enum(['low', 'medium', 'high']),
  }),
  topFixes: z
    .array(
      z.object({ title: z.string().min(1), reason: z.string().min(1), questionId: z.string() })
    )
    .min(1)
    .transform((fixes) => fixes.slice(0, 3)),
});

export type AiReport = z.infer<typeof AiReportSchema>;

export const AI_REPORT_SHAPE = `{
  "rubricScores": [{ "dimension": "<exact rubric dimension name>", "score": <integer 1-5>, "evidenceQuote": "<short exact quote from a candidate turn, or an empty string>" }],
  "perQuestion": [{
    "questionId": "<id from the question plan>",
    "answerTurns": [<"turn" numbers of the candidate turns that answer this question or its follow-ups>],
    "score": <integer 1-5>,
    "whatWorked": ["<max 2 items>"],
    "whatWasMissing": ["<max 3 items>"],
    "improvedStructureOutline": ["<1 to 6 bullet points>"]
  }],
  "contentMetrics": { "starCompletenessPct": <integer 0-100>, "specificityRating": "low" | "medium" | "high" },
  "topFixes": [{ "title": "<short title>", "reason": "<one sentence>", "questionId": "<id from the question plan>" }]
}`;

export const AiDrillSchema = z.object({
  score,
  whatImproved: strings(3).default([]),
  stillMissing: strings(3).default([]),
  improvedStructureOutline: strings(5).refine((items) => items.length > 0, 'at least one bullet'),
});

// The same shapes as JSON Schema, for providers that can enforce them. Strict mode needs every
// field to be required and no extra fields.
const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const list = (items: unknown) => ({ type: 'array', items });
const text = { type: 'string' };
const integer = { type: 'integer' };

export function reportJsonSchema(dimensions: string[], questionIds: string[]) {
  const questionId = { type: 'string', enum: questionIds };
  return object({
    rubricScores: list(
      object({
        dimension: { type: 'string', enum: dimensions },
        score: integer,
        evidenceQuote: text,
      })
    ),
    perQuestion: list(
      object({
        questionId,
        answerTurns: list(integer),
        score: integer,
        whatWorked: list(text),
        whatWasMissing: list(text),
        improvedStructureOutline: list(text),
      })
    ),
    contentMetrics: object({
      starCompletenessPct: integer,
      specificityRating: { type: 'string', enum: ['low', 'medium', 'high'] },
    }),
    topFixes: list(object({ title: text, reason: text, questionId })),
  });
}

export const DRILL_JSON_SCHEMA = object({
  score: integer,
  whatImproved: list(text),
  stillMissing: list(text),
  improvedStructureOutline: list(text),
});
