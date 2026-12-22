import { describe, expect, it } from 'vitest';
import { describeDiagram } from '@/components/rooms/WhiteboardRoom';
import { buildFallbackReply, buildOneWayReply } from '@/lib/ai/fallback-interviewer';
import {
  cleanReply,
  isClosingReply,
  splitPanelSpeaker,
  withoutSnapshots,
  withSnapshot,
} from '@/lib/interview/room';
import { computeDeliveryMetrics } from '@/lib/metrics/delivery';

const plan = [{ text: 'First question?' }, { text: 'Second question?' }];
const base = { level: 'mid', role: 'Engineer', questionPlan: plan };
type Turn = { speaker: 'ai' | 'user'; text: string };

describe('interviewer replies', () => {
  it('hides the end marker, also while it is still arriving', () => {
    expect(cleanReply('Goodbye. [END_INTERVIEW]')).toBe('Goodbye.');
    expect(cleanReply('Goodbye. [END_INT')).toBe('Goodbye.');
    expect(isClosingReply('Goodbye. [END_INTERVIEW]')).toBe(true);
    expect(isClosingReply('Goodbye.')).toBe(false);
  });

  it('asks every planned question, then closes', () => {
    const turns: Turn[] = [];
    let reply = '';
    for (let i = 0; i < 10 && !isClosingReply(reply); i++) {
      reply = buildFallbackReply({ ...base, turns });
      turns.push({ speaker: 'ai', text: reply }, { speaker: 'user', text: 'Short answer.' });
    }
    const asked = turns.filter((t) => t.speaker === 'ai').map((t) => t.text);
    expect(asked.filter((t) => t.includes('First question?'))).toHaveLength(1);
    expect(asked.filter((t) => t.includes('Second question?'))).toHaveLength(1);
    expect(isClosingReply(reply)).toBe(true);
  });

  it('closes when time is up', () => {
    const turns: Turn[] = [
      { speaker: 'ai', text: 'First question?' },
      { speaker: 'user', text: 'An answer.' },
    ];
    expect(isClosingReply(buildFallbackReply({ ...base, turns, timeUp: true }))).toBe(true);
    expect(isClosingReply(buildFallbackReply({ ...base, turns }))).toBe(false);
  });

  it('names a panel speaker and keeps them for their follow-up', () => {
    const first = buildFallbackReply({ ...base, formatSlug: 'panel', turns: [] });
    const followUp = buildFallbackReply({
      ...base,
      formatSlug: 'panel',
      turns: [
        { speaker: 'ai', text: first },
        { speaker: 'user', text: 'Short.' },
      ],
    });
    expect(splitPanelSpeaker(first).name).toBe('Alex');
    expect(splitPanelSpeaker(followUp).name).toBe('Alex');
    expect(splitPanelSpeaker('Thanks: go on')).toEqual({ name: null, text: 'Thanks: go on' });
  });

  it('one-way interviews only present the planned questions', () => {
    const turns: Turn[] = [];
    expect(buildOneWayReply({ questionPlan: plan, turns })).toBe(
      'Question 1 of 2: First question?'
    );
    turns.push({ speaker: 'ai', text: 'q1' }, { speaker: 'user', text: '' });
    expect(buildOneWayReply({ questionPlan: plan, turns })).toBe(
      'Question 2 of 2: Second question?'
    );
    turns.push({ speaker: 'ai', text: 'q2' }, { speaker: 'user', text: '' });
    expect(isClosingReply(buildOneWayReply({ questionPlan: plan, turns }))).toBe(true);
  });
});

describe('workspace snapshots', () => {
  const code = 'const a = [1];\n[not a marker]\nreturn a;';

  it('replaces the previous snapshot of the same kind and keeps the words', () => {
    let draft = withSnapshot('My approach is a map.', 'Code Snapshot', '1/3 passed', code);
    draft = withSnapshot(draft, 'Code Snapshot', '3/3 passed', code);
    expect(draft.match(/\[Code Snapshot/g)).toHaveLength(1);
    expect(draft).toContain('3/3 passed');
    expect(withoutSnapshots(draft)).toBe('My approach is a map.');
  });

  it('keeps snapshots of another kind', () => {
    const draft = withSnapshot(
      withSnapshot('', 'Whiteboard', 'Phase: API', 'boxes'),
      'Case Scratchpad',
      '',
      'notes'
    );
    expect(draft).toContain('[Whiteboard');
    expect(draft).toContain('[Case Scratchpad]');
  });

  it('does not count snapshots as speech, and gives typed answers no pace', () => {
    const text = withSnapshot('We used a map.', 'Code Snapshot', '', 'i = i + 1; // like um');
    const metrics = computeDeliveryMetrics([{ speaker: 'user', text, startMs: 0, endMs: 60000 }]);
    expect(metrics).toMatchObject({
      totalUserWords: 4,
      fillerCount: 0,
      iCount: 0,
      weCount: 1,
      wordsPerMinute: null,
      avgAnswerLengthSec: null,
    });
  });

  it('describes the drawn boxes and arrows', () => {
    const box = { type: 'box' as const, y: 0, width: 100, height: 50 };
    const text = describeDiagram([
      { ...box, id: 'a', x: 0, label: 'API', kind: 'service' },
      { ...box, id: 'b', x: 300, label: 'Orders', kind: 'db' },
      { type: 'arrow', id: 'c', x1: 105, y1: 25, x2: 295, y2: 25 },
    ] as Parameters<typeof describeDiagram>[0]);
    expect(text).toContain('API (service), Orders (database)');
    expect(text).toContain('API -> Orders');
    expect(describeDiagram([])).toBe('');
  });
});
