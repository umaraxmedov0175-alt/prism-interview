import { describe, it, expect } from 'vitest';
import { CASE_LIBRARY, casesForQuestions } from '@/lib/ai/cases';
import { CODING_PROBLEMS } from '@/lib/ai/coding-problems';
import { buildInterviewerSystemPrompt } from '@/lib/ai/prompts/interviewer';
import { MVP_QUESTIONS, MVP_TRACKS } from '@/lib/ai/question-bank';
import { buildQuestionPlan, questionCount } from '@/lib/ai/question-planner';
import { PUBLIC_QUESTIONS } from '@/lib/content/catalog';

describe('question bank', () => {
  it('has unique ids and texts, known tracks and real workspaces', () => {
    expect(new Set(MVP_QUESTIONS.map((q) => q.id)).size).toBe(MVP_QUESTIONS.length);
    expect(new Set(MVP_QUESTIONS.map((q) => q.text)).size).toBe(MVP_QUESTIONS.length);
    const workspaces = [...CASE_LIBRARY, ...CODING_PROBLEMS].map((w) => w.id);
    for (const q of MVP_QUESTIONS) {
      expect(MVP_TRACKS.some((t) => t.slug === q.trackSlug)).toBe(true);
      expect(q.followUps.length).toBeGreaterThan(0);
      if (q.workspaceId) expect(workspaces).toContain(q.workspaceId);
    }
  });

  it('gives every question advice for its own track', () => {
    for (const q of PUBLIC_QUESTIONS) {
      expect(q.strongAnswerPoints.length).toBeGreaterThan(0);
      expect(q.commonMistakes.length).toBeGreaterThan(0);
    }
  });
});

describe('buildQuestionPlan', () => {
  it.each(MVP_TRACKS.map((t) => t.slug))(
    'fills every length for %s without repeats',
    (trackSlug) => {
      for (const durationMinutes of [10, 20, 30]) {
        const plan = buildQuestionPlan({ trackSlug, durationMinutes });
        expect(plan).toHaveLength(questionCount(trackSlug, durationMinutes));
        expect(new Set(plan.map((q) => q.id)).size).toBe(plan.length);
        expect(plan.every((q) => q.trackSlug === trackSlug)).toBe(true);
      }
    }
  );

  it('asks fewer questions when each one takes longer', () => {
    expect(questionCount('behavioral', 10)).toBe(3);
    expect(questionCount('system-design', 10)).toBe(1);
    expect(questionCount('consulting', 30)).toBe(3);
  });

  it('prioritizes questions that match the job description', () => {
    for (let i = 0; i < 20; i++) {
      const plan = buildQuestionPlan({
        trackSlug: 'software-engineering',
        durationMinutes: 10,
        jobDescription: 'Looking for an engineer experienced in idempotency and REST APIs.',
      });
      expect(plan.some((q) => q.id === 'swe-3')).toBe(true);
    }
  });

  it('does not repeat recent questions while unused ones are left', () => {
    const first = buildQuestionPlan({ trackSlug: 'behavioral', durationMinutes: 30 });
    const recentQuestionIds = first.map((q) => q.id);
    const second = buildQuestionPlan({
      trackSlug: 'behavioral',
      durationMinutes: 30,
      recentQuestionIds,
    });
    expect(second.some((q) => recentQuestionIds.includes(q.id))).toBe(false);
  });

  it('returns to the oldest questions when all were used', () => {
    const ids = MVP_QUESTIONS.filter((q) => q.trackSlug === 'consulting').map((q) => q.id);
    const plan = buildQuestionPlan({
      trackSlug: 'consulting',
      durationMinutes: 10,
      recentQuestionIds: ids,
    });
    expect(plan[0].id).toBe(ids[ids.length - 1]);
  });

  it('puts exactly one coding task in a software interview', () => {
    for (let i = 0; i < 20; i++) {
      const plan = buildQuestionPlan({ trackSlug: 'software-engineering', durationMinutes: 20 });
      expect(plan.filter((q) => q.workspaceId)).toHaveLength(1);
    }
  });
});

describe('case interviews', () => {
  const library = MVP_QUESTIONS.find((q) => q.workspaceId === CASE_LIBRARY[0].id)!;
  const plain = MVP_QUESTIONS.find((q) => q.trackSlug === 'consulting' && !q.workspaceId)!;

  it('opens the case that is asked, also without exhibits', () => {
    const [a, b] = casesForQuestions([library, plain]);
    expect(a.id).toBe(CASE_LIBRARY[0].id);
    expect(b).toMatchObject({ prompt: plain.text, exhibits: [] });
  });

  it('gives the interviewer the case figures', () => {
    const prompt = buildInterviewerSystemPrompt({
      personaName: 'Alex',
      interviewerRole: 'Interviewer',
      level: 'mid',
      role: 'Consultant',
      format: 'one-on-one-video',
      durationMinutes: 10,
      difficulty: 'realistic',
      persona: 'neutral',
      questionPlan: [library],
      maxAnswerSeconds: 150,
      interviewLanguage: 'en',
      elapsedMinutes: 0,
      timeUp: false,
    });
    expect(prompt).toContain(CASE_LIBRARY[0].exhibits[0].rows[0].value);
  });
});
