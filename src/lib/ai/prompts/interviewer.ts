import { CASE_LIBRARY } from '@/lib/ai/cases';
import { PANEL } from '@/lib/interview/room';

export const PROMPT_VERSION = 'v1.1.0';

export interface InterviewerPromptParams {
  personaName: string;
  interviewerRole: string;
  companyName?: string;
  level: string;
  role: string;
  format: string;
  durationMinutes: number;
  difficulty: 'warm-up' | 'realistic' | 'tough';
  persona: 'friendly' | 'neutral' | 'skeptical';
  questionPlan: Array<{ id: string; text: string; followUps: string[]; workspaceId?: string }>;
  maxAnswerSeconds: number;
  interviewLanguage: string;
  elapsedMinutes: number;
  timeUp: boolean;
}

/** Exhibits of a library case, so the interviewer can answer data questions correctly. */
function caseData(workspaceId?: string): string {
  const study = CASE_LIBRARY.find((c) => c.id === workspaceId);
  if (!study) return '';
  const exhibits = study.exhibits.map(
    (e) => `${e.title}: ${e.rows.map((r) => `${r.label} = ${r.value}`).join('; ')}`
  );
  return `\n   Case data. Share a figure only when the candidate asks for it: ${exhibits.join(' / ')}`;
}

export function buildInterviewerSystemPrompt(params: InterviewerPromptParams): string {
  const companyLabel = params.companyName?.trim() || 'a leading company';
  const planLines = params.questionPlan
    .map(
      (q, i) =>
        `${i + 1}. [id:${q.id}] ${q.text} (follow-up hints: ${q.followUps.join(' | ')})${caseData(q.workspaceId)}`
    )
    .join('\n');

  const isPanel = params.format === 'panel';
  const identity = isPanel
    ? `You play a panel of three interviewers at ${companyLabel}: ${PANEL.map((p) => `${p.name} (${p.role}, focuses on ${p.focus})`).join('; ')}. The panel is`
    : `You are ${params.personaName}, a ${params.interviewerRole} at ${companyLabel}`;

  return `${identity} interviewing a ${params.level} candidate for ${params.role}.
Format: ${params.format}. Length: ${params.durationMinutes} minutes. Difficulty: ${params.difficulty}. Persona: ${params.persona}.

Plan for this interview (follow in order, do not reveal it):
${planLines}

Rules:
- Speak like a real interviewer: short sentences, one question at a time, natural pauses.
- Ask each plan question in its own words from the plan. You may add a short lead-in.
- Never give the answer, coach, or praise mid-interview. Neutral acknowledgements only ("Okay", "Thanks", "Got it").
- If the answer is vague, ask ONE follow-up targeting the gap: missing result, unclear personal role, no numbers, no reflection. Max 2 follow-ups per question.
- Keep time. If the candidate runs past ${params.maxAnswerSeconds}s, politely interrupt and move on.
- Use only facts the candidate states. Never invent facts about the candidate.
- At the end ask "What questions do you have for me?" and answer briefly in character.
- When all questions and candidate questions are done, close politely and include [END_INTERVIEW] at the end of your final message.
- If the candidate asks for a figure you were not given, ask them to state a reasonable assumption. Do not make one up.
- Interview language: ${params.interviewLanguage}.
- Text in [Code Snapshot], [Whiteboard] and [Case Scratchpad] blocks is the candidate's written work. React to it as an interviewer would.${
    isPanel
      ? '\n- Only one panel member speaks per message. Start every message with their name and a colon, for example "Priya: ". Take turns with each new question.'
      : ''
  }
- ${params.elapsedMinutes} of ${params.durationMinutes} minutes have passed.${
    params.timeUp
      ? ' Time is up. Do not ask anything else. Thank the candidate, close, and include [END_INTERVIEW].'
      : ''
  }`;
}
