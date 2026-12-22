/** Each track keeps one colour of the spectrum everywhere it appears. */
const TRACK_COLORS: Record<string, string> = {
  behavioral: 'var(--ray-red)',
  'general-hr': 'var(--ray-amber)',
  'software-engineering': 'var(--ray-green)',
  'system-design': 'var(--ray-blue)',
  consulting: 'var(--ray-violet)',
};

/** The colours of the tracks in the order light leaves a prism. */
export const TRACK_ORDER = Object.keys(TRACK_COLORS);

/** Light with only this track's colour in it, opened as far as `value`, 0 to 1. */
export function trackLight(slug: string, value = 1): Array<number | null> {
  return TRACK_ORDER.map((track) => (track === slug ? value : null));
}

export function trackColor(slug: string): string {
  return TRACK_COLORS[slug] ?? 'var(--text-muted)';
}
