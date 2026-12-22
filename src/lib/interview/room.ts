export type SnapshotKind = 'Code Snapshot' | 'Whiteboard' | 'Case Scratchpad';

const END_MARKER = '[END_INTERVIEW]';
const SNAPSHOT_BLOCK = /\n*\[(Code Snapshot|Whiteboard|Case Scratchpad)[^\]\n]*\]\n[\s\S]*?\n\[\/\1\]/g;

/** Hide the end marker, including one that is still streaming in. */
export function cleanReply(raw: string): string {
  return raw.replaceAll(END_MARKER, '').replace(/\[[A-Z_]*$/, '').trim();
}

export function isClosingReply(raw: string): boolean {
  return raw.includes(END_MARKER);
}

/** Put a workspace snapshot in the draft, replacing the previous one of the same kind. */
export function withSnapshot(draft: string, kind: SnapshotKind, label: string, body: string): string {
  const rest = draft
    .replace(SNAPSHOT_BLOCK, (block, found) => (found === kind ? '' : block))
    .trim();
  if (!body.trim()) return rest;
  const block = `[${kind}${label ? ` | ${label.replace(/[\]\n]/g, ' ')}` : ''}]\n${body}\n[/${kind}]`;
  return rest ? `${rest}\n\n${block}` : block;
}

/** What the candidate said or typed, without code, whiteboard or scratchpad content. */
export function withoutSnapshots(text: string): string {
  return text.replace(SNAPSHOT_BLOCK, '').trim();
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export const PANEL = [
  { name: 'Alex', role: 'hiring manager', focus: 'results and ownership', pitch: 1 },
  { name: 'Priya', role: 'senior team member', focus: 'technical and practical detail', pitch: 1.25 },
  { name: 'Sam', role: 'partner from another team', focus: 'communication and collaboration', pitch: 0.8 },
] as const;

/** Panel replies start with the speaker's name, for example "Priya: Thanks. ..." */
export function splitPanelSpeaker(text: string): { name: string | null; text: string } {
  const match = text.match(/^\**(Alex|Priya|Sam)\**:\**\s*/);
  return match ? { name: match[1], text: text.slice(match[0].length) } : { name: null, text };
}

export const ONE_WAY_PREP_SEC = 30;
export const ONE_WAY_ANSWER_SEC = 120;
