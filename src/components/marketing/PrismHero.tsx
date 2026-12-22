'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { readAnswer } from '@/lib/marketing/answer-signals';
import { BEAM_SLOPE, targetOf } from '@/lib/prism/stage';
import { PrismBack, PrismFront, usePrism } from '@/components/prism/use-prism';

const HEADLINE = [
  ['Practice', 'before'],
  ['the', 'interview.'],
];

const SAMPLES = {
  behavioral: {
    label: 'Behavioral',
    question: 'Tell me about a disagreement at work.',
    answer: 'I tested both options and cut checkout time from 420ms to 115ms.',
    withoutNumbers: 'What changed, in numbers?',
    withNumbers: 'What would you do differently?',
  },
  'system-design': {
    label: 'System Design',
    question: 'Design a rate limiter for a public API.',
    answer: 'I would use token buckets in Redis to handle 50k requests a second.',
    withoutNumbers: 'How much traffic do you expect?',
    withNumbers: 'What happens if Redis fails?',
  },
  consulting: {
    label: 'Consulting',
    question: 'Retention fell from 118% to 104%. Why?',
    answer: 'I would split the 14 points into lost customers and smaller contracts.',
    withoutNumbers: 'Which numbers would you ask for?',
    withNumbers: 'Which customers would you check first?',
  },
};
type SampleKey = keyof typeof SAMPLES;

export function PrismHero() {
  const [track, setTrack] = useState<SampleKey>('behavioral');
  const [answer, setAnswer] = useState(SAMPLES.behavioral.answer);
  const signals = useMemo(() => readAnswer(answer), [answer]);
  const sample = SAMPLES[track];
  const hasNumbers = signals[0].value > 0;

  const heroRef = useRef<HTMLElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDListElement>(null);

  const prism = usePrism(
    heroRef,
    labelsRef,
    (hero) => {
      const origin = hero.getBoundingClientRect();
      const zone = zoneRef.current!.getBoundingClientRect();
      const box = boxRef.current!.getBoundingClientRect();
      const wide = zone.left > box.left + 40;
      const size = wide
        ? Math.min(660, zone.width * 0.72, zone.height * 1.4)
        : Math.min(380, zone.width * 0.86);
      const glass = {
        x: zone.left - origin.left + size * (wide ? 0.42 : 0.36),
        y: zone.top - origin.top + zone.height * (wide ? 0.32 : 0.4),
        size,
      };
      // The answer leaves the side of its box, or the edge of the page on a phone.
      const target = targetOf(glass);
      const x = wide ? box.right - origin.left : 0;
      const y = target[1] + (target[0] - x) * BEAM_SLOPE;
      const boxTop = box.top - origin.top;
      return {
        prism: glass,
        source: [
          x,
          wide ? Math.min(boxTop + box.height, Math.max(boxTop, y)) : Math.min(boxTop - 24, y),
        ],
      };
    },
    { values: signals.map((signal) => signal.value), words: answer }
  );

  return (
    <section
      ref={heroRef}
      className="relative flex min-h-[calc(100svh-64px)] flex-col overflow-hidden px-4 pt-5 sm:px-8 lg:pt-3"
    >
      <PrismBack prism={prism} />

      <h1 className="display relative text-[16.6vw] leading-[0.9] text-text lg:text-[min(12.1vw,23svh)] lg:leading-[0.86]">
        {HEADLINE.map((line, l) => (
          <span key={l} className="lg:block">
            {line.map((word, w) => (
              <span key={word}>
                <span className="rise-mask" data-behind-glass>
                  <span className="rise" style={{ animationDelay: `${(l * 2 + w) * 45}ms` }}>
                    {word}
                  </span>
                </span>{' '}
              </span>
            ))}
          </span>
        ))}
      </h1>

      <div className="relative mt-6 grid flex-1 gap-x-8 gap-y-6 lg:mt-5 lg:grid-cols-12">
        <div className="contents flex-col justify-between gap-5 lg:col-span-4 lg:flex lg:pb-5">
          <div className="order-3 space-y-5 pb-10 lg:order-none lg:space-y-4 lg:pb-0">
            <p className="max-w-[24ch] text-[22px] font-semibold leading-tight text-text">
              Answer an AI interviewer. See what to fix. Free.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button size="lg" asChild>
                <Link href="/app/practice/new">Start practicing</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/questions">See questions</Link>
              </Button>
            </div>
          </div>

          <div ref={boxRef} className="order-2 border border-text bg-surface lg:order-none">
            <div className="flex border-b border-border" role="tablist" aria-label="Try a track">
              {(Object.keys(SAMPLES) as SampleKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={track === key}
                  onClick={() => {
                    setTrack(key);
                    setAnswer(SAMPLES[key].answer);
                  }}
                  className={`min-h-11 flex-1 px-2 text-[13px] font-semibold transition-colors ${
                    track === key ? 'bg-text text-bg' : 'text-text-muted hover:text-text'
                  }`}
                >
                  {SAMPLES[key].label}
                </button>
              ))}
            </div>
            <div className="px-4 py-3">
              <p className="voice text-xl leading-tight text-text">{sample.question}</p>
              <label htmlFor="hero-answer" className="mt-2 block text-[13px] text-text-muted">
                Edit this answer
              </label>
              <textarea
                id="hero-answer"
                rows={2}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                className="mt-1 w-full resize-none border-b-2 border-text bg-transparent py-1.5 text-base leading-snug text-text"
              />
              <p className="mt-2 text-[15px] leading-snug text-text">
                <span className="text-text-muted">Next question: </span>
                <span className="voice text-[17px]">
                  {hasNumbers ? sample.withNumbers : sample.withoutNumbers}
                </span>
              </p>
            </div>
          </div>
        </div>

        <div
          ref={zoneRef}
          className="relative order-1 -mr-4 min-h-[270px] sm:-mr-8 sm:min-h-[380px] lg:col-span-8 lg:min-h-0"
        >
          <dl ref={labelsRef} className="absolute inset-y-0 right-3 grid grid-rows-5 sm:right-8">
            {signals.map((signal) => (
              <div
                key={signal.id}
                className="flex gap-2 self-center justify-self-end bg-text px-2.5 py-1 text-sm text-bg"
              >
                <dt>{signal.label}</dt>
                <dd className="figure">{signal.reading}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <PrismFront prism={prism} />
    </section>
  );
}
