import { z } from 'zod';
import { checkAiAccess } from '@/lib/ai/access';
import { getTextClient, getTextModel } from '@/lib/ai/client';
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

const TEXT_HEADERS = { 'Content-Type': 'text/plain; charset=utf-8' };

export async function POST(request: Request) {
  try {
    const { questionIds: questionPlan, ...parsed } = await readJson(request, ChatRequestSchema);
    const timeUp = parsed.elapsedSec >= parsed.durationMinutes * 60;

    if (parsed.formatSlug === 'one-way-recorded') {
      return new Response(buildOneWayReply({ ...parsed, questionPlan }), { headers: TEXT_HEADERS });
    }

    const denied = await checkAiAccess('chat');
    if (denied) return denied;
    const ai = getTextClient();

    if (!ai) {
      return new Response(buildFallbackReply({ ...parsed, questionPlan, timeUp }), { headers: TEXT_HEADERS });
    }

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

    const historyText =
      parsed.turns.length === 0
        ? 'Start the interview with a brief greeting and ask the first question from the plan.'
        : parsed.turns
            .map((t) => `${t.speaker === 'ai' ? 'Interviewer' : 'Candidate'}: ${t.text}`)
            .join('\n');

    const stream = await ai.models.generateContentStream({
      model: getTextModel(),
      contents: historyText,
      config: { systemInstruction, temperature: 0.4 },
    });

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
