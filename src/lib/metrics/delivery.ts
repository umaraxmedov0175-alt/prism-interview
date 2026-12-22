import { countWords, withoutSnapshots } from '@/lib/interview/room';

export interface TranscriptTurnInput {
  speaker: 'ai' | 'user';
  text: string;
  startMs: number;
  endMs: number;
  /** Present only for answers given by voice. Typed answers have no speaking pace. */
  speech?: { ms: number; words: number };
  wordTimestamps?: Array<{ word: string; startMs: number; endMs: number }>;
}

export interface DeliveryMetrics {
  /** Null when nothing was spoken. */
  wordsPerMinute: number | null;
  totalUserWords: number;
  fillerCount: number;
  fillerPercentage: number;
  fillerBreakdown: Record<string, number>;
  hedgingCount: number;
  hedgingBreakdown: Record<string, number>;
  longPauseCount: number;
  longestPauseMs: number;
  /** Null when nothing was spoken. */
  avgAnswerLengthSec: number | null;
  iCount: number;
  weCount: number;
}

const FILLER_WORDS = ['um', 'uh', 'like', 'you know', 'basically', 'actually'];
const HEDGING_PHRASES = ['i think', 'maybe', 'kind of', 'sort of', 'i guess'];

function countOccurrences(text: string, phrase: string): number {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
  return (text.match(regex) ?? []).length;
}

export function computeDeliveryMetrics(turns: TranscriptTurnInput[]): DeliveryMetrics {
  const userTurns = turns
    .filter((t) => t.speaker === 'user')
    .map((t) => ({ ...t, text: withoutSnapshots(t.text) }))
    .filter((t) => t.text.length > 0);
  const spoken = userTurns.flatMap((t) => (t.speech && t.speech.words > 0 ? [t.speech] : []));

  let totalUserWords = 0;

  const fillerBreakdown: Record<string, number> = {};
  const hedgingBreakdown: Record<string, number> = {};
  let fillerCount = 0;
  let hedgingCount = 0;
  let longPauseCount = 0;
  let longestPauseMs = 0;
  let iCount = 0;
  let weCount = 0;

  for (const turn of userTurns) {
    totalUserWords += countWords(turn.text);

    const lower = turn.text.toLowerCase();

    for (const filler of FILLER_WORDS) {
      const count = countOccurrences(lower, filler);
      if (count > 0) {
        fillerBreakdown[filler] = (fillerBreakdown[filler] ?? 0) + count;
        fillerCount += count;
      }
    }

    // Sentence-start "so"
    const sentenceStartSo = (lower.match(/(?:^|[.!?]\s+)so\b/g) ?? []).length;
    if (sentenceStartSo > 0) {
      fillerBreakdown['so (sentence start)'] =
        (fillerBreakdown['so (sentence start)'] ?? 0) + sentenceStartSo;
      fillerCount += sentenceStartSo;
    }

    for (const hedge of HEDGING_PHRASES) {
      const count = countOccurrences(lower, hedge);
      if (count > 0) {
        hedgingBreakdown[hedge] = (hedgingBreakdown[hedge] ?? 0) + count;
        hedgingCount += count;
      }
    }

    iCount += (lower.match(/\b(i|i'm|i've|i'd|my|me)\b/g) ?? []).length;
    weCount += (lower.match(/\b(we|we're|we've|we'd|our|us)\b/g) ?? []).length;

    if (turn.wordTimestamps && turn.wordTimestamps.length > 1) {
      for (let i = 1; i < turn.wordTimestamps.length; i++) {
        const gap = turn.wordTimestamps[i].startMs - turn.wordTimestamps[i - 1].endMs;
        if (gap > longestPauseMs) longestPauseMs = gap;
        if (gap > 2000) longPauseCount += 1;
      }
    }
  }

  const spokenMs = spoken.reduce((sum, s) => sum + Math.max(1000, s.ms), 0);
  const spokenWords = spoken.reduce((sum, s) => sum + s.words, 0);
  const wordsPerMinute = spokenMs > 0 ? Math.round(spokenWords / (spokenMs / 60000)) : null;
  const fillerPercentage =
    totalUserWords > 0 ? Number(((fillerCount / totalUserWords) * 100).toFixed(1)) : 0;
  const avgAnswerLengthSec =
    spoken.length > 0 ? Math.round(spokenMs / 1000 / spoken.length) : null;

  return {
    wordsPerMinute,
    totalUserWords,
    fillerCount,
    fillerPercentage,
    fillerBreakdown,
    hedgingCount,
    hedgingBreakdown,
    longPauseCount,
    longestPauseMs,
    avgAnswerLengthSec,
    iCount,
    weCount,
  };
}
