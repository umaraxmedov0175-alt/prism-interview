'use client';

import { useState } from 'react';
import Link from 'next/link';
import { trackColor } from '@/lib/content/track-colors';

export interface IndexedQuestion {
  slug: string;
  text: string;
  trackSlug: string;
  trackName: string;
  difficulty: string;
}

export function QuestionIndex({ questions }: { questions: IndexedQuestion[] }) {
  const [track, setTrack] = useState('all');
  const tracks = Array.from(new Map(questions.map((q) => [q.trackSlug, q.trackName])));
  const shown = questions.filter((q) => track === 'all' || q.trackSlug === track);

  return (
    <div className="mx-auto max-w-[1384px] px-4 pb-24 sm:px-8">
      <div role="group" aria-label="Filter by track" className="flex flex-wrap gap-2 py-6">
        {[['all', 'All tracks'] as const, ...tracks].map(([slug, name]) => (
          <button
            key={slug}
            type="button"
            aria-pressed={track === slug}
            onClick={() => setTrack(slug)}
            className={`inline-flex h-11 items-center gap-2.5 border border-text px-4 text-[15px] font-semibold ${
              track === slug ? 'bg-text text-bg' : 'text-text hover:bg-surface'
            }`}
          >
            {slug !== 'all' && (
              <span
                aria-hidden="true"
                className="h-3 w-3"
                style={{ backgroundColor: trackColor(slug) }}
              />
            )}
            {name}
          </button>
        ))}
      </div>
      <p role="status" className="pb-3 text-[15px] text-text-muted">
        {shown.length} questions
      </p>
      <ul className="border-b border-text">
        {shown.map((q) => (
          <li key={q.slug} className="border-t border-text">
            <Link
              href={`/questions/${q.slug}`}
              className="question-row relative grid gap-x-8 gap-y-1 py-5 pl-5 pr-2 sm:grid-cols-[1fr_auto] sm:items-baseline"
              style={{ '--row': trackColor(q.trackSlug) } as React.CSSProperties}
            >
              <span className="voice text-[clamp(1.35rem,2.3vw,2rem)] leading-[1.15]">
                {q.text}
              </span>
              <span className="text-[15px]">
                {q.trackName}, {q.difficulty}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
