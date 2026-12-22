'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { TrackArt } from '@/components/marketing/TrackArt';

export interface JourneyTrack {
  slug: string;
  word: string;
  name: string;
  focus: string;
  tool: string;
  question: { id: string; text: string };
  questionCount: number;
  color: string;
  text: string;
}

/** Five full-screen panels that slide over each other while the page scrolls. */
export function TrackJourney({ tracks }: { tracks: JourneyTrack[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = ref.current;
    if (!wrap) return;
    const panels = Array.from(wrap.children) as HTMLElement[];
    let frame = 0;

    function update() {
      frame = 0;
      const top = wrap!.getBoundingClientRect().top;
      const step = wrap!.offsetHeight / panels.length;
      panels.forEach((panel, i) => {
        // Panels are sticky, so their own position says nothing. Use where they belong.
        const p = Math.max(-1, Math.min(1, (top + i * step) / window.innerHeight));
        panel.style.setProperty('--p', p.toFixed(4));
      });
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div ref={ref}>
      {tracks.map((track, i) => {
        const flipped = i % 2 === 1;
        return (
          <article
            key={track.slug}
            className="track-panel on-colour flex flex-col px-4 pb-6 pt-[calc(6vw+64px)] sm:px-8 sm:pb-8"
            style={{ backgroundColor: track.color, color: track.text }}
          >
            <div
              aria-hidden="true"
              className={`track-word absolute top-[calc(6vw+76px)] text-[30vw] opacity-[0.16] lg:text-[25vw] ${
                flipped ? 'right-[-3vw]' : 'left-[-2vw]'
              }`}
            >
              <span className="ghost-word block">{track.word}</span>
            </div>

            <div className="relative mx-auto grid w-full max-w-[1320px] flex-1 content-center items-center gap-x-16 gap-y-5 lg:grid-cols-12">
              <div
                className={`track-art mx-auto h-[34svh] max-h-[560px] lg:h-[60svh] ${
                  flipped ? 'lg:order-2 lg:col-span-5' : 'lg:col-span-5'
                }`}
                style={{ '--tilt': flipped ? -1 : 1 } as React.CSSProperties}
              >
                <TrackArt slug={track.slug} />
              </div>

              <div className="space-y-4 lg:col-span-7 lg:space-y-7">
                <h3 className="display text-[clamp(2rem,4.6vw,4.5rem)]">{track.name}</h3>
                <p className="voice max-w-[24ch] text-[clamp(1.35rem,2.5vw,2.4rem)] leading-[1.12]">
                  {track.question.text}
                </p>
                <p className="hidden max-w-[52ch] text-[17px] leading-snug sm:block">
                  {track.focus} Your room has {track.tool}.
                </p>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <Link
                    href={`/app/drills?questionId=${encodeURIComponent(track.question.id)}`}
                    className="ray-button inline-flex h-12 items-center gap-2 bg-[#111113] px-6 font-semibold text-white"
                  >
                    Answer this one
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/questions"
                    className="inline-flex h-12 items-center font-semibold underline decoration-2 underline-offset-4"
                  >
                    See all {track.questionCount} questions
                  </Link>
                </div>
              </div>
            </div>

            <div
              aria-hidden="true"
              className="absolute bottom-6 right-4 hidden items-center gap-3 sm:right-8 sm:flex"
            >
              <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeDasharray="1 5.074"
                  opacity=".6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  pathLength={tracks.length}
                  strokeDasharray={`${i + 1} ${tracks.length}`}
                />
              </svg>
              <span className="figure absolute right-0 w-16 text-center text-[15px]">
                {i + 1}/{tracks.length}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
