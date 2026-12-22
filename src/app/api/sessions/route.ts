import { NextResponse } from 'next/server';
import { z } from 'zod';
import { buildQuestionPlan } from '@/lib/ai/question-planner';
import { errorResponse, readJson } from '@/lib/api/request';
import * as fields from '@/lib/api/schemas';

const CreateSessionSchema = z.object({
  trackSlug: fields.trackSlug,
  formatSlug: fields.formatSlug.default('one-on-one-video'),
  level: fields.level.default('mid'),
  role: fields.role.default('Software Engineer'),
  companyName: fields.companyName,
  jobDescription: fields.jobDescription,
  durationMinutes: fields.durationMinutes.default(10),
  difficulty: fields.difficulty.default('realistic'),
  persona: fields.persona.default('neutral'),
  recentQuestionIds: z.array(z.string().max(64)).max(60).default([]),
  interviewLanguage: z.literal('en').default('en'),
});

export async function POST(request: Request) {
  try {
    const { recentQuestionIds, ...parsed } = await readJson(request, CreateSessionSchema);
    return NextResponse.json({
      id: crypto.randomUUID(),
      ...parsed,
      questionPlan: buildQuestionPlan({ ...parsed, recentQuestionIds }),
      status: 'live',
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    return errorResponse(err, 'Could not create the session. Please try again.');
  }
}
