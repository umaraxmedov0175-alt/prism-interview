import { describe, it, expect } from 'vitest';
import { buildFallbackReply } from '@/lib/ai/fallback-interviewer';
import { groupAnswers } from '@/lib/ai/answer-groups';
import { MVP_QUESTIONS } from '@/lib/ai/question-bank';

describe('interview progression regressions', () => {
  const plan = MVP_QUESTIONS.slice(0, 3);
  const answer = 'I led 5 engineers and owned the complete migration from initial design through deployment and performance monitoring, reducing latency by 40 percent while maintaining customer availability throughout the entire rollout.';
  it('advances after detailed answers and closes after candidate questions', () => {
    const turns: Array<{speaker: 'ai' | 'user'; text: string}> = [];
    const input = {level:'mid',role:'Engineer',questionPlan:plan,turns};
    for (const q of plan) {
      const reply = buildFallbackReply(input);
      expect(reply).toContain(q.text);
      turns.push({speaker:'ai',text:reply},{speaker:'user',text:answer});
    }
    const closing = buildFallbackReply(input);
    turns.push({speaker:'ai',text:closing},{speaker:'user',text:'No questions, thank you.'});
    expect(buildFallbackReply(input)).toContain('[END_INTERVIEW]');
  });
  it('keeps follow-up answers with the original question', () => {
    const groups = groupAnswers(plan, [
      {speaker:'ai',text:plan[0].text},{speaker:'user',text:'Original answer'},
      {speaker:'ai',text:'Can you give more detail?'},{speaker:'user',text:'Follow-up answer'},
      {speaker:'ai',text:plan[1].text},{speaker:'user',text:'Second answer'},
    ]);
    expect(groups.get(plan[0].id)).toEqual(['Original answer','Follow-up answer']);
    expect(groups.get(plan[1].id)).toEqual(['Second answer']);
    expect(groups.has(plan[2].id)).toBe(false);
  });
});
