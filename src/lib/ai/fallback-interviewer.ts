export function buildFallbackReply(input: { level: string; role: string; questionPlan: Array<{text: string}>; turns: Array<{speaker: 'ai' | 'user'; text: string}> }): string {
  const userTurns = input.turns.filter((t) => t.speaker === 'user');
  const aiTurns = input.turns.filter((t) => t.speaker === 'ai');

  if (aiTurns.length === 0) {
    const firstQ = input.questionPlan[0]?.text ?? 'Tell me about a challenging project you led.';
    return `Hi, thanks for joining today. I'm excited to learn about your background for the ${input.level} ${input.role} role. Let's jump right in: ${firstQ}`;
  }

  const lastUser = userTurns[userTurns.length - 1]?.text ?? '';
  const hasNumbers = /\d+/.test(lastUser);
  const lastAi = aiTurns[aiTurns.length - 1]?.text ?? '';

  if (lastAi.includes('Before we close, what questions do you have for me?')) {
    return 'Thanks for your questions and your time today. [END_INTERVIEW]';
  }

  // Check if we should ask a follow-up for vague/short answers (max 1 follow-up in fallback)
  const alreadyFollowedUp =
    lastAi.includes('specific individual role') ||
    lastAi.includes('measurable') ||
    lastAi.includes('differently');

  if (!alreadyFollowedUp && (lastUser.split(/\s+/).length < 25 || !hasNumbers)) {
    return 'Thanks. Could you share your specific individual role there, and any measurable outcome or numbers?';
  }

  // Advance to next question based on how many main questions have been asked
  const asked = input.questionPlan.map((q, index) =>
    aiTurns.some(t => t.text.includes(q.text)) ? index : -1
  );
  const nextIndex = Math.max(-1, ...asked) + 1;

  if (nextIndex < input.questionPlan.length) {
    return `Got it, thanks for sharing that. Moving on: ${input.questionPlan[nextIndex].text}`;
  }

  if (!lastAi.includes('What questions do you have for me?')) {
    return 'That wraps up my questions. Before we close, what questions do you have for me?';
  }

  return 'Great question—our team focuses heavily on rapid iteration and clear ownership. Thanks for your time today; we will follow up soon. [END_INTERVIEW]';
}

