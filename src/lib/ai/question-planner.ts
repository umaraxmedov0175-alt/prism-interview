import { MVP_QUESTIONS, type SeedQuestion } from '@/lib/ai/question-bank';

const DIFFICULTY_ORDER = { easy: 0, medium: 1, hard: 2 } as const;
const PREFERRED_DIFFICULTY = { 'warm-up': 'easy', realistic: 'medium', tough: 'hard' } as const;
/** One design or case question takes about 10 minutes. */
const LONG_QUESTION_TRACKS = ['system-design', 'consulting'];
const COMMON_WORDS = new Set(
  'about able after also and any are been both could does each every experience for from have help into like many more most need other over people role should some strong team than that the their them then they this time what when where which will with work working would years you your'.split(
    ' '
  )
);

export function questionCount(trackSlug: string, durationMinutes: number): number {
  const step = durationMinutes <= 10 ? 0 : durationMinutes <= 20 ? 1 : 2;
  return (LONG_QUESTION_TRACKS.includes(trackSlug) ? 1 : 3) + step;
}

function keywords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}+#]+/u)
      .map((w) => (w.length > 4 ? w.replace(/s$/, '') : w))
      .filter((w) => w.length > 2 && !COMMON_WORDS.has(w))
  );
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function buildQuestionPlan(params: {
  trackSlug: string;
  durationMinutes: number;
  jobDescription?: string;
  difficulty?: 'warm-up' | 'realistic' | 'tough';
  /** Questions from earlier interviews, newest first. */
  recentQuestionIds?: string[];
  random?: () => number;
}): SeedQuestion[] {
  const pool = MVP_QUESTIONS.filter((q) => q.trackSlug === params.trackSlug);
  const jobWords = keywords(params.jobDescription ?? '');
  const preferred = PREFERRED_DIFFICULTY[params.difficulty ?? 'realistic'];
  const recent = params.recentQuestionIds ?? [];

  const ranked = shuffled(pool, params.random ?? Math.random)
    .map((question) => {
      const words = keywords(`${question.category} ${question.text} ${question.whyAsked}`);
      const jobMatches = [...words].filter((w) => jobWords.has(w)).length;
      const lastUsed = recent.indexOf(question.id);
      return {
        question,
        // 0 when unused, then higher the more recently it was asked.
        recency: lastUsed === -1 ? 0 : recent.length - lastUsed,
        fit: jobMatches * 2 + (question.difficulty === preferred ? 1 : 0),
      };
    })
    .sort((a, b) => a.recency - b.recency || b.fit - a.fit)
    .map((r) => r.question);

  const count = questionCount(params.trackSlug, params.durationMinutes);
  let plan = ranked.slice(0, count);

  // A software interview has exactly one coding task, because there is one editor.
  if (params.trackSlug === 'software-engineering') {
    const coding = ranked.find((q) => q.workspaceId);
    const discussion = ranked.filter((q) => !q.workspaceId).slice(0, count - 1);
    plan = coding ? [...discussion, coding] : ranked.slice(0, count);
  }

  return plan.sort(
    (a, b) =>
      Number(b.id === 'hr-1') - Number(a.id === 'hr-1') ||
      DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty]
  );
}
