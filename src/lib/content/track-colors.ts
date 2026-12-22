/** Each track keeps one colour of the spectrum everywhere it appears. */
const TRACK_COLORS: Record<string, string> = {
  behavioral: 'var(--ray-red)',
  'general-hr': 'var(--ray-amber)',
  'software-engineering': 'var(--ray-green)',
  'system-design': 'var(--ray-blue)',
  consulting: 'var(--ray-violet)',
};

export function trackColor(slug: string): string {
  return TRACK_COLORS[slug] ?? 'var(--text-muted)';
}
