const CUT = ' [shortened]';

/**
 * Shorten only the longest turns until the whole conversation fits, so long code or whiteboard
 * snapshots do not push the request over the provider's limit.
 */
export function fitTurns<T extends { text: string }>(turns: T[], maxChars: number): T[] {
  const size = (cap: number) => turns.reduce((sum, t) => sum + Math.min(t.text.length, cap), 0);
  let cap = Math.max(0, ...turns.map((t) => t.text.length));
  if (size(cap) <= maxChars) return turns;
  while (cap > 100 && size(cap) > maxChars) cap = Math.floor(cap * 0.9);
  return turns.map((t) => (t.text.length > cap ? { ...t, text: t.text.slice(0, cap) + CUT } : t));
}
