import { z } from 'zod';
import { checkAiAccess } from '@/lib/ai/access';
import { getTextClient, getTextModel } from '@/lib/ai/client';
import { fitTurns } from '@/lib/ai/fit-turns';
import { buildFallbackReply, buildOneWayReply } from '@/lib/ai/fallback-interviewer';
import { buildInterviewerSystemPrompt } from '@/lib/ai/prompts/interviewer';
import { errorResponse, readJson } from '@/lib/api/request';
import * as fields from '@/lib/api/schemas';

const ChatRequestSchema = z.object({
  trackSlug: fields.trackSlug,
  level: fields.level,
  role: fields.role,
  companyName: fields.companyName,
  formatSlug: fields.formatSlug.default('one-on-one-video'),
  durationMinutes: fields.durationMinutes.default(10),
  difficulty: fields.difficulty.default('realistic'),
  persona: fields.persona.default('neutral'),
  questionIds: fields.questionIds,
  elapsedSec: z.number().min(0).max(86_400).default(0),
  turns: fields.turnList(z.object({ speaker: z.enum(['ai', 'user']), text: fields.turnText })),
});

const MAX_HISTORY_CHARS = 14_000;
const TEXT_HEADERS = { 'Content-Type': 'text/plain; charset=utf-8' };

export async function POST(request: Request) {
  try {
    const { questionIds: questionPlan, ...parsed } = await readJson(request, ChatRequestSchema);
    const timeUp = parsed.elapsedSec >= parsed.durationMinutes * 60;

    if (parsed.formatSlug === 'one-way-recorded') {
      return new Response(buildOneWayReply({ ...parsed, questionPlan }), { headers: TEXT_HEADERS });
    }

    const plannedReply = () =>
      new Response(buildFallbackReply({ ...parsed, questionPlan, timeUp }), {
        headers: TEXT_HEADERS,
      });
    // The greeting and the goodbye are the same every time, so they do not use up the AI limit.
    if (timeUp || !parsed.turns.some((t) => t.speaker === 'ai')) return plannedReply();

    const denied = await checkAiAccess('chat');
    // Out of AI replies for today: finish the interview with the planned questions.
    if (denied) return denied.status === 429 ? plannedReply() : denied;
    const ai = getTextClient();

    if (!ai) return plannedReply();

    const systemInstruction = buildInterviewerSystemPrompt({
      personaName: 'Alex',
      interviewerRole: parsed.trackSlug === 'general-hr' ? 'Recruiter' : 'Senior Interviewer',
      companyName: parsed.companyName,
      level: parsed.level,
      role: parsed.role,
      format: parsed.formatSlug,
      durationMinutes: parsed.durationMinutes,
      difficulty: parsed.difficulty,
      persona: parsed.persona,
      questionPlan,
      maxAnswerSeconds: 150,
      interviewLanguage: 'en',
      elapsedMinutes: Math.floor(parsed.elapsedSec / 60),
      timeUp,
    });

    const historyText = fitTurns(parsed.turns, MAX_HISTORY_CHARS)
      .map((t) => `${t.speaker === 'ai' ? 'Interviewer' : 'Candidate'}: ${t.text}`)
      .join('\n');

    let stream;
    try {
      stream = await ai.models.generateContentStream({
        model: getTextModel('chat'),
        contents: historyText,
        config: { systemInstruction, temperature: 0.4 },
      });
    } catch (err) {
      console.error('Interviewer AI failed, using the planned questions', err);
      return plannedReply();
    }

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const text = chunk.text;
            if (text) controller.enqueue(encoder.encode(text));
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(readable, { headers: TEXT_HEADERS });
  } catch (err) {
    return errorResponse(err, 'The interviewer could not reply. Please try again.');
  }
}
