import { asksQuestion } from '@/lib/ai/answer-groups';
import { PANEL } from '@/lib/interview/room';

interface FallbackInput {
  level: string;
  role: string;
  formatSlug?: string;
  timeUp?: boolean;
  questionPlan: Array<{ text: string; followUps?: string[] }>;
  turns: Array<{ speaker: 'ai' | 'user'; text: string }>;
}

const DEFAULT_FOLLOW_UP = 'Can you give me a more specific example, with numbers if you have them?';
// The AI interviewer words this in its own way.
const ASKED_CLOSING = /questions (do you have )?for (me|us)\b/i;
const CLOSING_QUESTION = 'Before we close, what questions do you have for me?';

function lastAskedIndex(input: FallbackInput): number {
  const ai = input.turns.filter((t) => t.speaker === 'ai');
  return Math.max(
    -1,
    ...input.questionPlan.map((q, i) => (ai.some((t) => asksQuestion(t.text, q.text)) ? i : -1))
  );
}

function followUpFor(input: FallbackInput, asked: number): string {
  return `Thanks. ${input.questionPlan[asked]?.followUps?.[0] ?? DEFAULT_FOLLOW_UP}`;
}

/**
 * Rule-based interviewer. Used without an AI key, for the opening and the closing, and to keep an
 * interview going when the AI cannot answer.
 */
export function buildFallbackReply(input: FallbackInput): string {
  const asked = lastAskedIndex(input);
  const reply = nextReply(input, asked);
  if (input.formatSlug !== 'panel') return reply;
  const isFollowUp = reply === followUpFor(input, asked);
  const speaker = PANEL[Math.max(0, isFollowUp ? asked : asked + 1) % PANEL.length];
  return `${speaker.name}: ${reply}`;
}

function nextReply(input: FallbackInput, asked: number): string {
  const aiTurns = input.turns.filter((t) => t.speaker === 'ai');
  const lastAi = aiTurns[aiTurns.length - 1]?.text ?? '';
  const lastUser = input.turns.filter((t) => t.speaker === 'user').pop()?.text ?? '';

  if (aiTurns.length === 0) {
    return `Hi, thanks for joining today. I'm excited to learn about your background for the ${input.level.replace('_', ' ')} ${input.role} role. Let's jump right in: ${input.questionPlan[0].text}`;
  }
  if (ASKED_CLOSING.test(lastAi)) {
    return 'Thanks for your questions and your time today. [END_INTERVIEW]';
  }
  if (input.timeUp) {
    return 'Thank you. We have reached the end of our time, so I will stop us there. Thanks for talking with me today. [END_INTERVIEW]';
  }

  const isVague = lastUser.split(/\s+/).length < 25 || !/\d+/.test(lastUser);
  const followUp = followUpFor(input, asked);
  if (isVague && !lastAi.includes(followUp)) return followUp;

  const next = input.questionPlan[asked + 1];
  if (next) return `Got it, thanks for sharing that. Moving on: ${next.text}`;
  return `That wraps up my questions. ${CLOSING_QUESTION}`;
}

/** One-way interviews only present the planned questions, so they never need an AI call. */
export function buildOneWayReply(input: Pick<FallbackInput, 'questionPlan' | 'turns'>): string {
  const index = input.turns.filter((t) => t.speaker === 'ai').length;
  const question = input.questionPlan[index];
  if (!question)
    return 'That was the last question. Thank you for recording your answers. [END_INTERVIEW]';
  return `Question ${index + 1} of ${input.questionPlan.length}: ${question.text}`;
}
