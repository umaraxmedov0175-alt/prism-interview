import { describe, expect, it } from 'vitest';
import { readAnswer } from '@/lib/marketing/answer-signals';

const byId = (answer: string) =>
  Object.fromEntries(readAnswer(answer).map((signal) => [signal.id, signal]));

describe('home page answer signals', () => {
  it('opens every ray for a specific, owned answer', () => {
    const s = byId('I benchmarked both options and cut p95 latency from 420ms to 115ms.');
    expect(s.numbers).toMatchObject({ reading: 'Detected', value: 1 });
    expect(s.ownership.value).toBe(1);
    expect(s.directness.value).toBe(1);
    expect(s.fluency.value).toBe(1);
  });

  it('narrows the rays for a vague answer', () => {
    const s = byId('Basically we kind of improved performance and maybe our users liked it.');
    expect(s.numbers).toMatchObject({ reading: 'Missing', value: 0 });
    expect(s.ownership.value).toBe(0);
    expect(s.directness.value).toBeLessThan(0.5);
    expect(s.fluency.value).toBeLessThan(0.5);
  });

  it('closes every ray when nothing was said', () => {
    expect(readAnswer('  ').map((signal) => signal.value)).toEqual([0, 0, 0, 0, 0]);
  });
});
