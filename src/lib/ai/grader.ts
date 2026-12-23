import { ZodError } from 'zod';
import { AiProviderError } from './errors';
import { groupAnswers } from './answer-groups';
import { getTextClient, getTextModel } from '@/lib/ai/client';
import { buildGraderPrompt, GRADER_PROMPT_VERSION } from '@/lib/ai/prompts/grader';
import { MVP_TRACKS, type SeedQuestion } from '@/lib/ai/question-bank';
import { parseModelJson } from '@/lib/ai/parse-json';
import { AiReportSchema, reportJsonSchema, type AiReport } from '@/lib/ai/schemas/ai-report';
import { DEMO_MODEL_VERSION } from '@/lib/ai/demo';
import { ReportSchema, type ReportOutput } from '@/lib/ai/schemas/report';
import { computeDeliveryMetrics, type TranscriptTurnInput } from '@/lib/metrics/delivery';

export interface GradeSessionInput {
  trackSlug: string;
  level: string;
  jobDescription?: string;
  questionPlan: SeedQuestion[];
  turns: TranscriptTurnInput[];
}

export interface GradeSessionResult {
  report: ReportOutput;
  deliveryMetrics: ReturnType<typeof computeDeliveryMetrics>;
  modelVersion: string;
  promptVersion: string;
}

export function scoreRubric(scores: Array<{ score: number; weight: number }>): {
  overallScore: number;
  hireSignal: ReportOutput['hireSignal'];
} {
  const totalWeight = scores.reduce((sum, r) => sum + r.weight, 0) || 1;
  const overallScore = Math.round(
    (scores.reduce((sum, r) => sum + (r.score / 5) * r.weight, 0) / totalWeight) * 100
  );
  const hireSignal =
    overallScore >= 85
      ? 'Strong yes'
      : overallScore >= 72
        ? 'Yes'
        : overallScore >= 60
          ? 'Lean yes'
          : overallScore >= 45
            ? 'Lean no'
            : overallScore >= 30
              ? 'No'
              : 'Strong no';
  return { overallScore, hireSignal };
}

function coveredKeywords(jobDescription: string | undefined, answerText: string): string[] {
  const spoken = new Set(answerText.toLowerCase().split(/\W+/));
  const words = (jobDescription ?? '').toLowerCase().split(/\W+/);
  return [...new Set(words)].filter((w) => w.length > 4 && spoken.has(w)).slice(0, 6);
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Combine the model's judgement with facts we already hold. */
export function assembleReport(input: GradeSessionInput, ai: AiReport): ReportOutput {
  const track = MVP_TRACKS.find((t) => t.slug === input.trackSlug) ?? MVP_TRACKS[0];
  const userText = input.turns
    .filter((t) => t.speaker === 'user')
    .map((t) => t.text)
    .join('\n');
  const spoken = normalize(userText);

  const rubricScores = track.rubric.map((dim) => {
    const match = ai.rubricScores.find((r) => normalize(r.dimension) === normalize(dim.name));
    if (!match) throw new Error(`rubricScores is missing the dimension "${dim.name}"`);
    const quote = normalize(match.evidenceQuote);
    return {
      dimension: dim.name,
      weight: dim.weight,
      score: match.score,
      evidenceQuote:
        quote && spoken.includes(quote) ? match.evidenceQuote : 'No direct quote from your answers',
    };
  });

  const grouped = groupAnswers(input.questionPlan, input.turns);
  const perQuestion = input.questionPlan.map((q) => {
    const match = ai.perQuestion.find((p) => p.questionId === q.id);
    if (!match) throw new Error(`perQuestion is missing the questionId "${q.id}"`);
    const cited = [...new Set(match.answerTurns)]
      .sort((a, b) => a - b)
      .map((i) => input.turns[i])
      .filter((t) => t?.speaker === 'user')
      .map((t) => t.text);
    const answers = cited.length > 0 ? cited : (grouped.get(q.id) ?? []);
    return {
      questionId: q.id,
      questionText: q.text,
      userTranscript: answers.join('\n\n') || '(No response recorded)',
      score: answers.length > 0 ? match.score : 1,
      whatWorked: match.whatWorked,
      whatWasMissing: match.whatWasMissing,
      improvedStructureOutline:
        match.improvedStructureOutline.length > 0
          ? match.improvedStructureOutline
          : ['[add your own detail]'],
    };
  });

  const planIds = new Set(input.questionPlan.map((q) => q.id));
  return ReportSchema.parse({
    ...scoreRubric(rubricScores),
    rubricScores,
    perQuestion,
    contentMetrics: {
      ...ai.contentMetrics,
      roleKeywordsCovered: coveredKeywords(input.jobDescription, userText),
    },
    topFixes: ai.topFixes.map((fix, i) => ({
      rank: i + 1,
      title: fix.title,
      reason: fix.reason,
      questionId: planIds.has(fix.questionId) ? fix.questionId : input.questionPlan[0].id,
    })),
  });
}

function describeError(err: unknown): string {
  if (err instanceof ZodError) {
    return err.issues
      .slice(0, 5)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
  }
  return err instanceof SyntaxError
    ? 'it was not valid JSON'
    : err instanceof Error
      ? err.message
      : 'unknown';
}

function buildFallbackReport(
  input: GradeSessionInput,
  delivery: ReturnType<typeof computeDeliveryMetrics>
): ReportOutput {
  const track = MVP_TRACKS.find((t) => t.slug === input.trackSlug) ?? MVP_TRACKS[0];
  const userTurns = input.turns.filter((t) => t.speaker === 'user' && t.text.trim().length > 0);
  const combinedText = userTurns.map((t) => t.text).join(' ');
  const hasNumbers = /\d+/.test(combinedText);
  const hasStrongI = delivery.iCount >= delivery.weCount;
  const wordCount = delivery.totalUserWords;

  const baseScore = wordCount === 0 ? 1 : wordCount < 40 ? 2 : wordCount < 100 ? 3 : 4;
  const specificityScore =
    wordCount === 0 ? 1 : hasNumbers ? Math.min(5, baseScore + 1) : Math.max(2, baseScore - 1);

  const rubricScores = track.rubric.map((dim, idx) => {
    const score =
      idx === 1
        ? specificityScore
        : idx === 2 && !hasStrongI
          ? Math.max(2, baseScore - 1)
          : baseScore;
    const sampleQuote =
      userTurns[idx % Math.max(1, userTurns.length)]?.text.slice(0, 120) ||
      'No relevant answer provided';
    return {
      dimension: dim.name,
      weight: dim.weight,
      score,
      evidenceQuote: sampleQuote,
    };
  });

  const { overallScore, hireSignal } = scoreRubric(rubricScores);

  const answers = groupAnswers(input.questionPlan, input.turns);
  const perQuestion = input.questionPlan.map((q) => {
    const transcript = (answers.get(q.id) ?? []).join('\n\n');
    const qScore = transcript.length === 0 ? 1 : /\d+/.test(transcript) ? 4 : 3;
    return {
      questionId: q.id,
      questionText: q.text,
      userTranscript: transcript || '(No response recorded)',
      score: qScore,
      whatWorked: transcript
        ? ['You gave an answer to this question.']
        : ['This question was not answered.'],
      whatWasMissing: [
        ...(/\d+/.test(transcript)
          ? []
          : ['Include specific numbers or metrics to prove the outcome.']),
        'Clarify your exact individual action vs. the team.',
      ].slice(0, 3),
      improvedStructureOutline: [
        `Situation: ${transcript ? transcript.slice(0, 60) + '...' : '[add your own detail]'}`,
        'Task: State your specific responsibility [add your own detail]',
        'Action: List 2 concrete steps you personally drove [add your own detail]',
        'Result & Learning: State the measured outcome and what you would change [add your own detail]',
      ],
    };
  });

  return {
    overallScore,
    hireSignal,
    rubricScores,
    perQuestion,
    contentMetrics: {
      starCompletenessPct: Math.min(100, Math.round((overallScore / 100) * 95)),
      roleKeywordsCovered: coveredKeywords(input.jobDescription, combinedText),
      specificityRating: hasNumbers ? 'high' : wordCount > 60 ? 'medium' : 'low',
    },
    topFixes: [
      {
        rank: 1,
        title: hasNumbers
          ? 'Sharpen personal ownership ("I" vs "we")'
          : 'Add measurable outcomes & numbers',
        reason: hasNumbers
          ? 'Highlight the exact decisions and actions you personally drove.'
          : 'Concrete metrics (%, latency, revenue, time saved) raise specificity scores.',
        questionId: input.questionPlan[0]?.id ?? 'beh-1',
      },
      {
        rank: 2,
        title: 'Close every story with reflection',
        reason: 'End with one sentence on what you learned or would do differently.',
        questionId: input.questionPlan[Math.min(1, input.questionPlan.length - 1)]?.id ?? 'beh-1',
      },
    ],
  };
}

export async function gradeSession(input: GradeSessionInput): Promise<GradeSessionResult> {
  const deliveryMetrics = computeDeliveryMetrics(input.turns);
  const track = MVP_TRACKS.find((t) => t.slug === input.trackSlug) ?? MVP_TRACKS[0];
  const ai = getTextClient();

  if (!ai) {
    return {
      report: buildFallbackReport(input, deliveryMetrics),
      deliveryMetrics,
      modelVersion: DEMO_MODEL_VERSION,
      promptVersion: GRADER_PROMPT_VERSION,
    };
  }

  const model = getTextModel('grading');
  let previousError: string | undefined;

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await ai.models.generateContent({
      model,
      contents: buildGraderPrompt({
        trackName: track.name,
        level: input.level,
        rubric: track.rubric,
        jobDescription: input.jobDescription,
        questionPlan: input.questionPlan,
        turns: input.turns,
        deliveryMetricsJson: JSON.stringify(deliveryMetrics),
        previousError,
      }),
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: reportJsonSchema(
          track.rubric.map((r) => r.name),
          input.questionPlan.map((q) => q.id)
        ),
        temperature: 0.2,
      },
    });
    try {
      const report = assembleReport(input, AiReportSchema.parse(parseModelJson(response.text)));
      return {
        report,
        deliveryMetrics,
        modelVersion: 'model' in response ? response.model : model,
        promptVersion: GRADER_PROMPT_VERSION,
      };
    } catch (err) {
      previousError = describeError(err);
      console.error(`Grader reply rejected (attempt ${attempt + 1}): ${previousError}`);
    }
  }

  throw new AiProviderError(
    'The AI could not produce a valid report. Your interview is saved, so please try again.',
    502
  );
}
