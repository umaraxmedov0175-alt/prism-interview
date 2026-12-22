'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { readAnswer } from '@/lib/marketing/answer-signals';
import { BACKDROP_REACH, createPrismRenderer } from '@/lib/marketing/prism-gl';

const HEADLINE = [
  ['Practice', 'the', 'exact'],
  ['interview', 'you', 'are'],
  ['about', 'to', 'face.'],
];

const SAMPLES = {
  behavioral: {
    label: 'Behavioral',
    question: 'Tell me about a time you disagreed with a teammate or manager.',
    answer:
      'I disagreed with our lead on caching strategy, so I benchmarked both options and cut checkout p95 latency from 420ms to 115ms.',
    withoutNumbers: 'What was your own role, and what numbers changed after launch?',
    withNumbers: 'What would you do differently if you faced that disagreement again?',
  },
  'system-design': {
    label: 'System Design',
    question: 'How would you design a rate limiter for a public API gateway?',
    answer:
      'I would place a token-bucket limiter at the edge backed by Redis Lua scripts to handle 50k req/s with sub-2ms overhead.',
    withoutNumbers: 'What throughput and latency are you designing for?',
    withNumbers: 'How do you handle a Redis shard failure without blocking real traffic?',
  },
  consulting: {
    label: 'Consulting',
    question: 'A SaaS client saw net revenue retention drop from 118% to 104%. Where do you start?',
    answer:
      'I would segment the 14-point drop between gross churn and contraction, then isolate which customer cohort drove 80% of the decline.',
    withoutNumbers: 'Which numbers would you ask for to split churn from contraction?',
    withNumbers: 'Small-business contraction doubled in Q3. What would you test next?',
  },
};
type SampleKey = keyof typeof SAMPLES;

interface Scene {
  width: number;
  height: number;
  /** Centre and side of the square the prism is drawn in. */
  prism: { x: number; y: number; size: number };
  zone: { top: number; height: number };
  /** Where the answer leaves its box. */
  source: { x: number; y: number };
  words: Array<{ text: string; x: number; baseline: number; width: number }>;
  font: string;
}

type Point = [number, number];

function rayPolygon(scene: Scene, index: number, value: number): Point[] {
  const { prism, zone, width } = scene;
  const startX = prism.x + prism.size * 0.04;
  const thin = prism.size * 0.022;
  const startY = prism.y + (index - 2) * thin;
  const slot = zone.height / 5;
  const endY = zone.top + slot * (index + 0.5);
  const half = (slot * (0.05 + 0.95 * value)) / 2;
  return [
    [startX, startY - thin / 2],
    [width, endY - half],
    [width, endY + half],
    [startX, startY + thin / 2],
  ];
}

/** One bar per word, as tall as the word is long: the shape of the answer on its way in. */
function answerBars(scene: Scene, answer: string): Point[][] {
  const { source, prism } = scene;
  const target: Point = [prism.x - prism.size * 0.1, prism.y];
  const length = Math.hypot(target[0] - source.x, target[1] - source.y);
  const [ux, uy] = [(target[0] - source.x) / length, (target[1] - source.y) / length];
  const words = answer.split(/\s+/).filter(Boolean);
  const count = Math.max(8, Math.floor(length / 7));
  return Array.from({ length: count }, (_, i) => {
    const word = words[Math.floor((i / count) * words.length)] ?? '';
    const taper = Math.min(1, (count - i) / (count * 0.3));
    const half = Math.max(1, Math.min(22, word.length * (i % 2 ? 1.1 : 2.1)) * taper);
    const [x, y] = [source.x + ux * i * 7, source.y + uy * i * 7];
    return [
      [x + uy * half, y - ux * half],
      [x - uy * half, y + ux * half],
    ];
  });
}

export function PrismHero() {
  const [track, setTrack] = useState<SampleKey>('behavioral');
  const [answer, setAnswer] = useState(SAMPLES.behavioral.answer);
  const signals = useMemo(() => readAnswer(answer), [answer]);
  const sample = SAMPLES[track];
  const hasNumbers = signals[0].value > 0;

  const heroRef = useRef<HTMLElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const raysRef = useRef<SVGGElement>(null);
  const barsRef = useRef<SVGPathElement>(null);
  const glassRef = useRef<SVGGElement>(null);

  const latest = useRef({ signals, answer, changed: true });
  useEffect(() => {
    latest.current = { signals, answer, changed: true };
  }, [signals, answer]);

  useEffect(() => {
    const hero = heroRef.current;
    const headline = headlineRef.current;
    const zone = zoneRef.current;
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const rays = raysRef.current;
    const bars = barsRef.current;
    const glass = glassRef.current;
    if (!hero || !headline || !zone || !box || !canvas || !rays || !bars || !glass) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const renderer = createPrismRenderer(canvas);
    const backdrop = document.createElement('canvas');
    const values = [0, 0, 0, 0, 0];
    const pointer = { x: 0, y: 0 };
    const lean = { x: 0, y: 0 };
    let scene: Scene | null = null;
    let colors = { bg: '', text: '', rays: [] as string[], dark: false };
    let frame = 0;
    let visible = true;
    let stale = true;

    function readColors() {
      const style = getComputedStyle(document.documentElement);
      const get = (name: string) => style.getPropertyValue(name).trim();
      colors = {
        bg: get('--bg'),
        text: get('--text'),
        rays: ['red', 'amber', 'green', 'blue', 'violet'].map((c) => get(`--ray-${c}`)),
        dark: document.documentElement.classList.contains('dark'),
      };
      stale = true;
    }

    function measure() {
      const origin = hero!.getBoundingClientRect();
      const zoneBox = zone!.getBoundingClientRect();
      const answerBox = box!.getBoundingClientRect();
      const wide = zoneBox.left > answerBox.left + 40;
      const size = wide
        ? Math.min(660, zoneBox.width * 0.72, zoneBox.height * 1.4)
        : Math.min(380, zoneBox.width * 0.86);
      const style = getComputedStyle(headline!);
      const fontSize = parseFloat(style.fontSize);
      const probe = document.createElement('canvas').getContext('2d')!;
      const font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
      probe.font = font;
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } =
        probe.measureText('Practice');

      scene = {
        width: origin.width,
        height: origin.height,
        prism: {
          x: zoneBox.left - origin.left + size * (wide ? 0.42 : 0.36),
          y: zoneBox.top - origin.top + zoneBox.height * (wide ? 0.32 : 0.4),
          size,
        },
        zone: { top: zoneBox.top - origin.top, height: zoneBox.height },
        source: wide
          ? {
              x: answerBox.right - origin.left,
              y: answerBox.top - origin.top + answerBox.height / 2,
            }
          : { x: answerBox.left - origin.left + 24, y: answerBox.top - origin.top },
        // The masks hold still while the words inside them animate, so measure the masks.
        words: Array.from(headline!.querySelectorAll<HTMLElement>('.rise-mask')).map((el) => {
          const r = el.getBoundingClientRect();
          const line = parseFloat(style.lineHeight);
          return {
            text: el.textContent ?? '',
            x: r.left - origin.left,
            baseline: r.top - origin.top + (line - up - down) / 2 + up,
            width: r.width,
          };
        }),
        font,
      };

      canvas!.style.display = 'block';
      canvas!.style.width = canvas!.style.height = `${size}px`;
      canvas!.style.left = `${scene.prism.x - size / 2}px`;
      canvas!.style.top = `${scene.prism.y - size / 2}px`;
      renderer?.resize(Math.round(size * Math.min(window.devicePixelRatio || 1, 1.5)));
      glass!.setAttribute(
        'transform',
        `translate(${scene.prism.x} ${scene.prism.y}) scale(${size / 2})`
      );
      stale = true;
    }

    /** Paints what lies behind the glass, at the same place as on the page. */
    function paintBackdrop(barLines: Point[][]) {
      if (!renderer || !scene) return;
      const span = scene.prism.size * BACKDROP_REACH;
      const pixels = Math.min(1024, Math.round(span * 1.25));
      if (backdrop.width !== pixels) backdrop.width = backdrop.height = pixels;
      const ctx = backdrop.getContext('2d')!;
      const scale = pixels / span;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, pixels, pixels);
      ctx.setTransform(
        scale,
        0,
        0,
        scale,
        -(scene.prism.x - span / 2) * scale,
        -(scene.prism.y - span / 2) * scale
      );
      values.forEach((value, i) => {
        ctx.fillStyle = colors.rays[i];
        ctx.beginPath();
        rayPolygon(scene!, i, value).forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.fill();
      });
      ctx.strokeStyle = colors.text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [a, b] of barLines) {
        ctx.moveTo(...a);
        ctx.lineTo(...b);
      }
      ctx.stroke();
      ctx.fillStyle = colors.text;
      ctx.font = scene.font;
      for (const word of scene.words) {
        ctx.save();
        ctx.translate(word.x, word.baseline);
        ctx.scale(word.width / Math.max(1, ctx.measureText(word.text).width), 1);
        ctx.fillText(word.text, 0, 0);
        ctx.restore();
      }
      renderer.setBackdrop(backdrop);
    }

    function draw(now: number) {
      frame = 0;
      if (!scene) return;
      const calm = still.matches;

      if (latest.current.changed) {
        latest.current.changed = false;
        stale = true;
      }
      let moving = false;
      latest.current.signals.forEach((signal, i) => {
        const gap = signal.value - values[i];
        if (Math.abs(gap) > 0.002) {
          values[i] = calm ? signal.value : values[i] + gap * 0.11;
          moving = true;
        } else {
          values[i] = signal.value;
        }
      });

      if (moving || stale) {
        stale = false;
        Array.from(rays!.children).forEach((el, i) =>
          el.setAttribute('points', rayPolygon(scene!, i, values[i]).join(' '))
        );
        const lines = answerBars(scene, latest.current.answer);
        bars!.setAttribute('d', lines.map(([a, b]) => `M${a.join(' ')}L${b.join(' ')}`).join(''));
        paintBackdrop(lines);
      }

      if (renderer) {
        const t = calm ? 0 : now / 1000;
        lean.x += (pointer.x - lean.x) * 0.06;
        lean.y += (pointer.y - lean.y) * 0.06;
        const scrolled = calm ? 0 : window.scrollY / window.innerHeight;
        renderer.draw(
          {
            x: 0.3 + Math.sin(t * 0.6) * 0.07 + lean.y * 0.3,
            y: -0.52 + Math.sin(t * 0.43) * 0.16 + lean.x * 0.55 + scrolled * 0.8,
            z: 0.06 + Math.sin(t * 0.31) * 0.05 - scrolled * 0.4,
          },
          colors.dark
        );
        glass!.style.display = 'none';
      }
      if (visible && (!calm || moving)) request();
    }
    function request() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function refresh() {
      measure();
      request();
    }

    const onPointer = (e: PointerEvent) => {
      if (still.matches || e.pointerType === 'touch') return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    // When motion is off the loop is stopped, so typing has to wake it.
    const onInput = () => setTimeout(request, 0);

    readColors();
    refresh();
    void document.fonts.ready.then(refresh);
    const resizes = new ResizeObserver(refresh);
    resizes.observe(hero);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) request();
    });
    sight.observe(hero);
    const themes = new MutationObserver(() => {
      readColors();
      request();
    });
    themes.observe(document.documentElement, { attributeFilter: ['class'] });
    window.addEventListener('pointermove', onPointer, { passive: true });
    hero.addEventListener('input', onInput);
    hero.addEventListener('click', onInput);

    return () => {
      cancelAnimationFrame(frame);
      resizes.disconnect();
      sight.disconnect();
      themes.disconnect();
      window.removeEventListener('pointermove', onPointer);
      hero.removeEventListener('input', onInput);
      hero.removeEventListener('click', onInput);
      renderer?.dispose();
    };
  }, []);

  return (
    <section
      ref={heroRef}
      className="relative flex min-h-[calc(100svh-64px)] flex-col overflow-hidden px-4 pt-5 sm:px-8 lg:pt-3"
    >
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
        <g ref={raysRef}>
          {signals.map((signal) => (
            <polygon key={signal.id} fill={signal.color} />
          ))}
        </g>
        <path ref={barsRef} stroke="var(--text)" strokeWidth="2" fill="none" />
        {/* Shown until the glass is ready, and for good where WebGL is missing. */}
        <g ref={glassRef} fill="var(--surface)" stroke="var(--text)" strokeWidth="0.012">
          <path d="M0 -.62 L.56 .34 L-.56 .34 Z" />
        </g>
      </svg>

      <h1
        ref={headlineRef}
        className="display relative text-[12.6vw] leading-[0.9] text-text lg:text-[min(8.8vw,15.5svh)] lg:leading-[0.86]"
      >
        {HEADLINE.map((line, l) => (
          <span key={l} className="lg:block">
            {line.map((word, w) => (
              <span key={word}>
                <span className="rise-mask">
                  <span className="rise" style={{ animationDelay: `${(l * 3 + w) * 45}ms` }}>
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
            <p className="max-w-[40ch] text-[17px] leading-snug text-text">
              An AI interviewer listens, pushes back when you are vague, and scores every answer
              against a published rubric. Free, and only for practice.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button size="lg" asChild>
                <Link href="/app/practice/new">Start a mock interview</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/questions">Browse questions</Link>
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
                Edit the answer below and watch the rays change
              </label>
              <textarea
                id="hero-answer"
                rows={3}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                className="mt-1 w-full resize-none border-b-2 border-text bg-transparent py-1.5 text-base leading-snug text-text"
              />
              <p className="mt-2 text-[15px] leading-snug text-text">
                <span className="text-text-muted">Then the interviewer asks: </span>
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
          <dl className="absolute inset-y-0 right-3 grid grid-rows-5 sm:right-8">
            {signals.map((signal) => (
              <div key={signal.id} className="flex items-center justify-end">
                <div className="flex gap-2 bg-text px-2.5 py-1 text-sm text-bg">
                  <dt>{signal.label}</dt>
                  <dd className="figure">{signal.reading}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute hidden" />
    </section>
  );
}
