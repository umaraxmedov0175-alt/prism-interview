'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { readAnswer } from '@/lib/marketing/answer-signals';
import { BACKDROP_REACH, createPrismRenderer } from '@/lib/marketing/prism-gl';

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
const TURN = Math.PI * 2;

interface Angles {
  x: number;
  y: number;
  z: number;
}

/** How the prism stands when nobody touches it. */
const REST: Angles = { x: 0.3, y: -0.52, z: 0.06 };

/** Where the light leaves the glass, and where it lands on the right edge of the page. */
interface Fan {
  startX: number;
  startY: number;
  middle: number;
  height: number;
}

/** Tipping the prism bends the light up or down. Turning it opens or closes the fan. */
function castFan(scene: Scene, angles: Angles): Fan {
  const { prism, zone } = scene;
  const tip = Math.sin(angles.x - REST.x);
  const turn = Math.sin(angles.y - REST.y);
  const roll = Math.sin(angles.z - REST.z);
  const spread = 0.86 + 0.32 * turn;
  // The fan may pass the edges of its area a little, never far enough to cover the headline.
  const room = 0.5 - spread / 2 + 0.14;
  const bend = room * Math.tanh((1.2 * tip + 0.3 * turn - 0.9 * roll) / room);
  return {
    startX: prism.x + prism.size * 0.04,
    startY: prism.y + prism.size * 0.22 * bend,
    middle: zone.top + zone.height * (0.5 + bend),
    height: zone.height * spread,
  };
}

function rayEnd(fan: Fan, index: number): number {
  return fan.middle + (fan.height / 5) * (index - 2);
}

function rayPolygon(scene: Scene, fan: Fan, index: number, value: number): Point[] {
  const thin = scene.prism.size * 0.022;
  const startY = fan.startY + (index - 2) * thin;
  const endY = rayEnd(fan, index);
  const half = ((fan.height / 5) * (0.05 + 0.95 * value)) / 2;
  return [
    [fan.startX, startY - thin / 2],
    [scene.width, endY - half],
    [scene.width, endY + half],
    [fan.startX, startY + thin / 2],
  ];
}

const LABEL_GAP = 34;

/** Labels ride on their rays, but stay readable: never on top of each other or outside. */
function labelOffsets(scene: Scene, fan: Fan): number[] {
  const { zone, width } = scene;
  const along = (width - 90 - fan.startX) / (width - fan.startX);
  const lowest = zone.height - LABEL_GAP / 2;
  const tops: number[] = [];
  for (let i = 0; i < 5; i++) {
    const wanted = fan.startY + (rayEnd(fan, i) - fan.startY) * along - zone.top;
    const above = i === 0 ? LABEL_GAP / 2 : tops[i - 1] + LABEL_GAP;
    tops.push(Math.min(lowest - (4 - i) * LABEL_GAP, Math.max(above, wanted)));
  }
  return tops.map((y, i) => y - (zone.height / 5) * (i + 0.5));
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
  const gripRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDListElement>(null);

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
    const grip = gripRef.current;
    const labels = labelsRef.current;
    if (!hero || !headline || !zone || !box || !canvas || !rays || !bars || !glass) return;
    if (!grip || !labels) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const renderer = createPrismRenderer(canvas);
    const backdrop = document.createElement('canvas');
    const values = [0, 0, 0, 0, 0];
    const pointer = { x: 0, y: 0 };
    const lean = { x: 0, y: 0 };
    // What a person adds by grabbing the prism, on top of its own slow movement.
    const spin = { x: 0, y: 0, vx: 0, vy: 0 };
    let held: { id: number; x: number; y: number } | null = null;
    let barLines: Point[][] = [];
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
      const gripSize = size * 0.7;
      grip!.style.width = grip!.style.height = `${gripSize}px`;
      grip!.style.left = `${scene.prism.x - gripSize / 2}px`;
      grip!.style.top = `${scene.prism.y - gripSize / 2}px`;
      renderer?.resize(Math.round(size * Math.min(window.devicePixelRatio || 1, 1.5)));
      glass!.setAttribute(
        'transform',
        `translate(${scene.prism.x} ${scene.prism.y}) scale(${size / 2})`
      );
      stale = true;
    }

    /** Paints what lies behind the glass, at the same place as on the page. */
    function paintBackdrop(fan: Fan) {
      if (!renderer || !scene) return;
      const span = scene.prism.size * BACKDROP_REACH;
      const pixels = Math.min(800, Math.round(span * 1.25));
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
        rayPolygon(scene!, fan, i, value).forEach(([x, y]) => ctx.lineTo(x, y));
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

      if (stale) {
        stale = false;
        barLines = answerBars(scene, latest.current.answer);
        bars!.setAttribute(
          'd',
          barLines.map(([a, b]) => `M${a.join(' ')}L${b.join(' ')}`).join('')
        );
      }

      if (!held) {
        spin.x += spin.vx;
        spin.y += spin.vy;
        spin.vx *= calm ? 0 : 0.95;
        spin.vy *= calm ? 0 : 0.95;
        // Once it slows down, it settles back the short way round.
        if (!calm && Math.abs(spin.vx) + Math.abs(spin.vy) < 0.01) {
          spin.x += (Math.round(spin.x / TURN) * TURN - spin.x) * 0.03;
          spin.y += (Math.round(spin.y / TURN) * TURN - spin.y) * 0.03;
        }
      }
      const t = calm ? 0 : now / 1000;
      lean.x += (pointer.x - lean.x) * 0.08;
      lean.y += (pointer.y - lean.y) * 0.08;
      const scrolled = calm ? 0 : window.scrollY / window.innerHeight;
      const angles: Angles = {
        x: REST.x + Math.sin(t * 0.6) * 0.06 + lean.y * 0.32 + spin.x,
        y: REST.y + Math.sin(t * 0.43) * 0.14 + lean.x * 0.65 + scrolled * 0.8 + spin.y,
        z: REST.z + Math.sin(t * 0.31) * 0.05 - scrolled * 0.4,
      };

      // The light always follows the glass.
      const fan = castFan(scene, angles);
      Array.from(rays!.children).forEach((el, i) =>
        el.setAttribute('points', rayPolygon(scene!, fan, i, values[i]).join(' '))
      );
      const offsets = labelOffsets(scene, fan);
      Array.from(labels!.children).forEach((el, i) => {
        (el as HTMLElement).style.transform = `translateY(${offsets[i].toFixed(1)}px)`;
      });
      if (renderer) {
        paintBackdrop(fan);
        renderer.draw(angles, colors.dark);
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
    const onGrab = (e: PointerEvent) => {
      if (e.button !== 0) return;
      held = { id: e.pointerId, x: e.clientX, y: e.clientY };
      spin.vx = spin.vy = 0;
      grip!.setPointerCapture(e.pointerId);
    };
    const onDrag = (e: PointerEvent) => {
      if (held?.id !== e.pointerId) return;
      spin.vy = (e.clientX - held.x) * 0.009;
      spin.vx = (e.clientY - held.y) * 0.007;
      spin.y += spin.vy;
      spin.x += spin.vx;
      held.x = e.clientX;
      held.y = e.clientY;
      request();
    };
    const onRelease = () => {
      held = null;
      request();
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
    grip.addEventListener('pointerdown', onGrab);
    grip.addEventListener('pointermove', onDrag);
    grip.addEventListener('lostpointercapture', onRelease);
    hero.addEventListener('input', onInput);
    hero.addEventListener('click', onInput);

    return () => {
      cancelAnimationFrame(frame);
      resizes.disconnect();
      sight.disconnect();
      themes.disconnect();
      window.removeEventListener('pointermove', onPointer);
      grip.removeEventListener('pointerdown', onGrab);
      grip.removeEventListener('pointermove', onDrag);
      grip.removeEventListener('lostpointercapture', onRelease);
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
        className="display relative text-[16.6vw] leading-[0.9] text-text lg:text-[min(12.1vw,23svh)] lg:leading-[0.86]"
      >
        {HEADLINE.map((line, l) => (
          <span key={l} className="lg:block">
            {line.map((word, w) => (
              <span key={word}>
                <span className="rise-mask">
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
      {/* Grab and turn the prism. A finger moving up or down still scrolls the page. */}
      <div
        ref={gripRef}
        aria-hidden="true"
        className="absolute cursor-grab touch-pan-y select-none rounded-full active:cursor-grabbing"
      />
    </section>
  );
}
