import { computeDeliveryMetrics } from '@/lib/metrics/delivery';

export interface AnswerSignal {
  id: 'numbers' | 'ownership' | 'directness' | 'fluency' | 'detail';
  label: string;
  /** What was counted, in words. */
  reading: string;
  /** 0 to 1: how wide this ray is drawn. */
  value: number;
  color: string;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The five things the home page counts in an answer while it is being typed. */
export function readAnswer(answer: string): AnswerSignal[] {
  const m = computeDeliveryMetrics([{ speaker: 'user', text: answer, startMs: 0, endMs: 0 }]);
  const numbers = (answer.match(/\d+(?:[.,]\d+)*/g) ?? []).length;
  const pronouns = m.iCount + m.weCount;
  const spoke = m.totalUserWords > 0;

  return [
    {
      id: 'numbers',
      label: 'Numbers',
      reading: numbers > 0 ? 'Detected' : 'Missing',
      value: clamp(numbers / 2),
      color: 'var(--ray-red)',
    },
    {
      id: 'ownership',
      label: 'I vs we',
      reading: `${m.iCount} / ${m.weCount}`,
      value: pronouns > 0 ? m.iCount / pronouns : 0,
      color: 'var(--ray-amber)',
    },
    {
      id: 'directness',
      label: 'Hedging',
      reading: m.hedgingCount === 0 ? 'None' : plural(m.hedgingCount, 'phrase'),
      value: spoke ? clamp(1 - m.hedgingCount * 0.4) : 0,
      color: 'var(--ray-green)',
    },
    {
      id: 'fluency',
      label: 'Fillers',
      reading: `${m.fillerPercentage}%`,
      value: spoke ? clamp(1 - m.fillerPercentage / 12) : 0,
      color: 'var(--ray-blue)',
    },
    {
      id: 'detail',
      label: 'Detail',
      reading: plural(m.totalUserWords, 'word'),
      value: clamp(m.totalUserWords / 30),
      color: 'var(--ray-violet)',
    },
  ];
}
