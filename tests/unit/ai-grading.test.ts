import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gradeSession, type GradeSessionInput } from '@/lib/ai/grader';
import { MVP_QUESTIONS, MVP_TRACKS } from '@/lib/ai/question-bank';

const plan = MVP_QUESTIONS.slice(0, 2);
const input: GradeSessionInput = {
  trackSlug: 'behavioral',
  level: 'mid',
  jobDescription: 'Own latency and reliability for checkout',
  questionPlan: plan,
  turns: [
    { speaker: 'ai', text: 'So, tell me about a disagreement.', startMs: 0, endMs: 1 },
    {
      speaker: 'user',
      text: 'I benchmarked both options and cut latency by 40%.',
      startMs: 1,
      endMs: 2,
    },
  ],
};

function aiReply() {
  return {
    rubricScores: MVP_TRACKS[0].rubric.map((r) => ({
      dimension: r.name,
      score: 4,
      evidenceQuote: 'I benchmarked both options',
    })),
    perQuestion: plan.map((q, i) => ({
      questionId: q.id,
      answerTurns: i === 0 ? [1] : [],
      score: 4,
      whatWorked: ['a', 'b', 'c'],
      whatWasMissing: ['d'],
      improvedStructureOutline: ['e'],
    })),
    contentMetrics: { starCompletenessPct: 71.6, specificityRating: 'high' },
    topFixes: [{ title: 'Add reflection', reason: 'It was missing.', questionId: 'made-up' }],
  };
}

const bodies: Array<{ messages: Array<{ content: string }> }> = [];
function mockReplies(...replies: unknown[]) {
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    const next = replies.shift();
    if (next instanceof Response) return next;
    return Response.json({
      choices: [{ message: { content: typeof next === 'string' ? next : JSON.stringify(next) } }],
    });
  });
}

describe('AI grading', () => {
  beforeEach(() => {
    bodies.length = 0;
    vi.stubEnv('GROQ_API_KEY', 'test');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('tells the model every field it must return', async () => {
    mockReplies(aiReply());
    await gradeSession(input);
    const prompt = bodies[0].messages[1].content;
    for (const field of [
      'rubricScores',
      'evidenceQuote',
      'perQuestion',
      'answerTurns',
      'whatWorked',
      'whatWasMissing',
      'improvedStructureOutline',
      'contentMetrics',
      'starCompletenessPct',
      'specificityRating',
      'topFixes',
    ]) {
      expect(prompt).toContain(`"${field}"`);
    }
  });

  it('computes the score in code and fills facts from the session', async () => {
    mockReplies('```json\n' + JSON.stringify(aiReply()) + '\n```');
    const { report } = await gradeSession(input);
    expect(report.overallScore).toBe(80);
    expect(report.hireSignal).toBe('Yes');
    expect(report.perQuestion[0].userTranscript).toContain('cut latency by 40%');
    expect(report.perQuestion[0].whatWorked).toHaveLength(2);
    expect(report.perQuestion[1]).toMatchObject({
      score: 1,
      userTranscript: '(No response recorded)',
    });
    expect(report.topFixes[0]).toMatchObject({ rank: 1, questionId: plan[0].id });
    expect(report.contentMetrics.roleKeywordsCovered).toEqual(['latency']);
  });

  it('does not show quotes the candidate never said', async () => {
    const reply = aiReply();
    reply.rubricScores[0].evidenceQuote = 'I saved the company two million dollars';
    mockReplies(reply);
    const { report } = await gradeSession(input);
    expect(report.rubricScores[0].evidenceQuote).toBe('No direct quote from your answers');
  });

  it('explains the problem to the model on retry', async () => {
    const incomplete = aiReply();
    incomplete.rubricScores.pop();
    mockReplies(incomplete, aiReply());
    await gradeSession(input);
    expect(bodies).toHaveLength(2);
    expect(bodies[1].messages[1].content).toContain('Communication and conciseness');
  });

  it('gives a plain message after two bad replies and tries the other model once on a rate limit', async () => {
    mockReplies({}, 'not json');
    await expect(gradeSession(input)).rejects.toMatchObject({ status: 502 });
    bodies.length = 0;
    const limited = () => new Response('secret', { status: 429 });
    mockReplies(limited(), limited());
    await expect(gradeSession(input)).rejects.toMatchObject({ status: 429 });
    expect(bodies).toHaveLength(2);
    mockReplies(limited(), aiReply());
    expect((await gradeSession(input)).modelVersion).toBe('openai/gpt-oss-20b');
  });
});
