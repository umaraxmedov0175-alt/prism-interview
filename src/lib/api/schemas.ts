import { z } from 'zod';
import { MVP_QUESTIONS, MVP_TRACKS, type SeedQuestion } from '@/lib/ai/question-bank';

const oneLine = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => s.replace(/\s+/g, ' '));

export const LEVELS = ['intern', 'junior', 'mid', 'senior', 'staff_lead', 'manager', 'executive'] as const;
export const FORMATS = [
  'one-on-one-video',
  'live-technical',
  'case-interview',
  'panel',
  'one-way-recorded',
] as const;

export const trackSlug = z.string().refine((s) => MVP_TRACKS.some((t) => t.slug === s), 'unknown track');
export const level = z.enum(LEVELS);
export const formatSlug = z.enum(FORMATS);
export const role = oneLine(120).pipe(z.string().min(1));
export const companyName = oneLine(120).optional();
export const jobDescription = z.string().trim().max(8000).optional();
export const difficulty = z.enum(['warm-up', 'realistic', 'tough']);
export const persona = z.enum(['friendly', 'neutral', 'skeptical']);
export const durationMinutes = z.number().int().min(10).max(60);

const MAX_TURNS = 120;
export const turnText = z.string().max(12_000);
export const turnList = <T extends z.ZodTypeAny>(turn: T) => z.array(turn).max(MAX_TURNS);

/** Clients send ids only, so they cannot put their own text into the system prompt. */
export const questionIds = z
  .array(z.string().max(64))
  .min(1)
  .max(8)
  .transform((ids, ctx): SeedQuestion[] => {
    const found = [...new Set(ids)].map((id) => MVP_QUESTIONS.find((q) => q.id === id));
    if (found.some((q) => !q)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'unknown question' });
      return z.NEVER;
    }
    return found as SeedQuestion[];
  });
