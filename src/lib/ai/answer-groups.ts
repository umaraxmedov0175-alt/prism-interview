import type { SeedQuestion } from './question-bank';

// Associate follow-ups with the most recently presented planned question.
export function groupAnswers(questions: SeedQuestion[], turns: Array<{speaker: 'ai' | 'user'; text: string}>) {
  const answers = new Map<string, string[]>();
  let active: string | undefined;
  for (const turn of turns) {
    if (turn.speaker === 'ai') {
      const question = questions.find(q => turn.text.includes(q.text));
      if (question) active = question.id;
    } else if (active && turn.text.trim()) {
      answers.set(active, [...(answers.get(active) ?? []), turn.text]);
    }
  }
  return answers;
}
