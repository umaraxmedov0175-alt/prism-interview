import type { SeedQuestion } from './question-bank';

const keyWords = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);

/** Whether the interviewer asked this planned question, word for word or slightly reworded. */
export function asksQuestion(turnText: string, questionText: string): boolean {
  if (turnText.includes(questionText)) return true;
  const wanted = [...keyWords(questionText)];
  const said = keyWords(turnText);
  return wanted.length >= 4 && wanted.filter((w) => said.has(w)).length / wanted.length >= 0.7;
}

// Associate follow-ups with the most recently presented planned question.
export function groupAnswers(
  questions: SeedQuestion[],
  turns: Array<{ speaker: 'ai' | 'user'; text: string }>
) {
  const answers = new Map<string, string[]>();
  let active: string | undefined;
  for (const turn of turns) {
    if (turn.speaker === 'ai') {
      const question =
        questions.find((q) => turn.text.includes(q.text)) ??
        questions.find((q) => asksQuestion(turn.text, q.text));
      if (question) active = question.id;
    } else if (active && turn.text.trim()) {
      answers.set(active, [...(answers.get(active) ?? []), turn.text]);
    }
  }
  return answers;
}
