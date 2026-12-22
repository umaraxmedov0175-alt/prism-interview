import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkAiAccess } from '@/lib/ai/access';
import { gradeSession } from '@/lib/ai/grader';
import { errorResponse, readJson } from '@/lib/api/request';
import * as fields from '@/lib/api/schemas';

const EndSessionSchema = z.object({
  trackSlug: fields.trackSlug,
  level: fields.level.default('mid'),
  jobDescription: fields.jobDescription,
  questionIds: fields.questionIds,
  turns: fields.turnList(
    z.object({
      speaker: z.enum(['ai', 'user']),
      text: fields.turnText,
      startMs: z.number(),
      endMs: z.number(),
      speech: z
        .object({ ms: z.number().min(0).max(3_600_000), words: z.number().int().min(0).max(20_000) })
        .optional(),
    })
  ),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { questionIds: questionPlan, ...parsed } = await readJson(request, EndSessionSchema);
    const denied = await checkAiAccess('report');
    if (denied) return denied;

    const result = await gradeSession({ ...parsed, questionPlan });
    return NextResponse.json({
      id: crypto.randomUUID(),
      sessionId: id,
      status: 'done',
      createdAt: new Date().toISOString(),
      ...result,
    });
  } catch (err) {
    return errorResponse(err, 'Could not grade this interview. Please try again.');
  }
}
