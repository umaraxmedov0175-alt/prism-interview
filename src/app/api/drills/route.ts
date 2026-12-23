import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkAiAccess } from '@/lib/ai/access';
import { getTextClient, getTextModel } from '@/lib/ai/client';
import { AiProviderError } from '@/lib/ai/errors';
import { parseModelJson } from '@/lib/ai/parse-json';
import { buildDrillPrompt } from '@/lib/ai/prompts/drill';
import { MVP_QUESTIONS } from '@/lib/ai/question-bank';
import { AiDrillSchema, DRILL_JSON_SCHEMA } from '@/lib/ai/schemas/ai-report';
import { errorResponse, readJson, RequestError } from '@/lib/api/request';

const DrillRequestSchema = z.object({
  questionId: z.string().min(1).max(64),
  previousFeedback: z.string().max(2000).optional(),
  attemptText: z.string().trim().min(5).max(12_000),
});

export async function POST(request: Request) {
  try {
    const parsed = await readJson(request, DrillRequestSchema);
    const question = MVP_QUESTIONS.find((q) => q.id === parsed.questionId);
    if (!question) throw new RequestError('This question no longer exists.', 404);
    const denied = await checkAiAccess('drill');
    if (denied) return denied;
    const ai = getTextClient();

    if (!ai) {
      const hasNumbers = /\d+/.test(parsed.attemptText);
      const wordCount = parsed.attemptText.trim().split(/\s+/).length;
      const score = wordCount < 20 ? 2 : hasNumbers && wordCount >= 40 ? 4 : 3;

      return NextResponse.json({
        id: crypto.randomUUID(),
        questionId: parsed.questionId,
        demo: true,
        feedback: {
          score,
          whatImproved: [
            wordCount >= 30
              ? 'Provided fuller context and clearer action steps.'
              : 'Attempted a direct response to the prompt.',
          ],
          stillMissing: [
            ...(hasNumbers ? [] : ['Add at least one concrete number or percentage.']),
            'Include a 1-sentence reflection on what you learned.',
          ],
          improvedStructureOutline: [
            `Situation & Task: ${parsed.attemptText.slice(0, 60)}...`,
            'Action: Highlight your own decision [add your own detail]',
            'Result: State the measurable outcome [add your own detail]',
          ],
        },
      });
    }

    const response = await ai.models.generateContent({
      model: getTextModel('grading'),
      contents: buildDrillPrompt({ ...parsed, questionText: question.text }),
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: DRILL_JSON_SCHEMA,
        temperature: 0.2,
      },
    });

    let feedback;
    try {
      feedback = AiDrillSchema.parse(parseModelJson(response.text));
    } catch (err) {
      console.error('Drill reply rejected', err);
      throw new AiProviderError('The AI reply could not be read. Please try again.', 502);
    }
    return NextResponse.json({
      id: crypto.randomUUID(),
      questionId: parsed.questionId,
      feedback,
    });
  } catch (err) {
    return errorResponse(err, 'Could not grade this drill. Please try again.');
  }
}
