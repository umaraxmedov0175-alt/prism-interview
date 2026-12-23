import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let denied: Response | null = null;
vi.mock('@/lib/ai/access', () => ({ checkAiAccess: async () => denied }));

import { POST } from '@/app/api/sessions/[id]/chat/route';
import { groupAnswers } from '@/lib/ai/answer-groups';
import { fitTurns } from '@/lib/ai/fit-turns';
import { MVP_QUESTIONS } from '@/lib/ai/question-bank';
import { getAiStatus } from '@/lib/ai/status';

const plan = MVP_QUESTIONS.filter((q) => q.trackSlug === 'behavioral').slice(0, 2);
let calls = 0;

function reply(turns: Array<{ speaker: 'ai' | 'user'; text: string }>, elapsedSec = 60) {
  return POST(
    new Request('http://x', {
      method: 'POST',
      body: JSON.stringify({
        trackSlug: 'behavioral',
        level: 'mid',
        role: 'Engineer',
        questionIds: plan.map((q) => q.id),
        elapsedSec,
        turns,
      }),
    })
  ).then((r) => r.text());
}

beforeEach(() => {
  calls = 0;
  denied = null;
  vi.stubEnv('GROQ_API_KEY', 'k');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', async () => {
    calls++;
    return new Response('', { status: 429 });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const answer = {
  speaker: 'user' as const,
  text: `I cut costs by 20% ${'and explained why '.repeat(12)}`,
};

it('greets and says goodbye without using the AI limit', async () => {
  expect(await reply([])).toContain(plan[0].text);
  expect(await reply([{ speaker: 'ai', text: plan[0].text }, answer], 6000)).toContain(
    '[END_INTERVIEW]'
  );
  expect(calls).toBe(0);
});

it('goes on with the next planned question when the AI is limited', async () => {
  const text = await reply([{ speaker: 'ai', text: `Okay. ${plan[0].text}` }, answer]);
  expect(calls).toBe(2);
  expect(text).toContain(plan[1].text);
});

it('goes on without AI when someone reaches their daily limit, but not when signed out', async () => {
  const turns = [{ speaker: 'ai' as const, text: plan[0].text }, answer];
  denied = Response.json({}, { status: 429 });
  expect(await reply(turns)).toContain(plan[1].text);
  denied = Response.json({ error: 'Sign in' }, { status: 401 });
  expect(await reply(turns)).toContain('Sign in');
  expect(calls).toBe(0);
});

it('recognises a planned question that was slightly reworded', () => {
  const reworded = plan[0].text.replace(/^\w+/, 'Okay, so').replace(/[.?]$/, ', please?');
  const answers = groupAnswers(plan, [{ speaker: 'ai', text: reworded }, answer]);
  expect(answers.get(plan[0].id)).toEqual([answer.text]);
});

it('shortens only the longest turns', () => {
  const turns = [{ text: 'short' }, { text: 'x'.repeat(10_000) }];
  const fitted = fitTurns(turns, 2_000);
  expect(fitted[0].text).toBe('short');
  expect(fitted[1].text.length).toBeLessThan(2_020);
  expect(fitTurns(turns, 20_000)).toBe(turns);
});

it('reports a rejected key, and remembers it for five minutes', async () => {
  let asked = 0;
  vi.stubGlobal('fetch', async () => {
    asked++;
    return new Response('', { status: 401 });
  });
  expect(await getAiStatus(1_000)).toBe('key-rejected');
  expect(await getAiStatus(2_000)).toBe('key-rejected');
  expect(asked).toBe(1);
  vi.stubGlobal('fetch', async () =>
    Response.json({ data: [{ id: 'openai/gpt-oss-20b' }, { id: 'openai/gpt-oss-120b' }] })
  );
  expect(await getAiStatus(1_000_000)).toBe('ok');
});
