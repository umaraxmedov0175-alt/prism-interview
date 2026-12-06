import { buildFallbackReply } from '@/lib/ai/fallback-interviewer';
import { checkAiAccess } from '@/lib/ai/access';
import { z } from 'zod';
import { getGeminiClient, getTextModel } from '@/lib/ai/client';
import { buildInterviewerSystemPrompt } from '@/lib/ai/prompts/interviewer';

const ChatRequestSchema = z.object({
  trackSlug: z.string(),
  level: z.string(),
  role: z.string(),
  companyName: z.string().optional(),
  formatSlug: z.string().default('one-on-one-video'),
  durationMinutes: z.number().default(10),
  difficulty: z.enum(['warm-up', 'realistic', 'tough']).default('realistic'),
  persona: z.enum(['friendly', 'neutral', 'skeptical']).default('neutral'),
  interviewLanguage: z.string().default('en'),
  questionPlan: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      followUps: z.array(z.string()).default([]),
    })
  ),
  turns: z.array(
    z.object({
      speaker: z.enum(['ai', 'user']),
      text: z.string(),
    })
  ),
});

export async function POST(request: Request) {
  const denied = await checkAiAccess();
  if (denied) return denied;
  try {
    const body = await request.json();
    const parsed = ChatRequestSchema.parse(body);
    const ai = getGeminiClient();

    if (!ai) {
      const reply = buildFallbackReply(parsed);
      return new Response(reply, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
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
      questionPlan: parsed.questionPlan,
      maxAnswerSeconds: 150,
      interviewLanguage: parsed.interviewLanguage,
    });

    const historyText =
      parsed.turns.length === 0
        ? 'Start the interview with a brief greeting and ask the first question from the plan.'
        : parsed.turns.map((t) => `${t.speaker === 'ai' ? 'Interviewer' : 'Candidate'}: ${t.text}`).join('\n');

    const stream = await ai.models.generateContentStream({
      model: getTextModel(),
      contents: historyText,
      config: {
        systemInstruction,
        temperature: 0.4,
      },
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

    return new Response(readable, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Chat error' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
