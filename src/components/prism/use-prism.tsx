'use client';

import { useEffect, useId, useRef, type RefObject } from 'react';
import {
  createPrismStage,
  REST,
  type Placement,
  type StageParts,
  type StageState,
} from '@/lib/prism/stage';

type Layers = { [K in Exclude<keyof StageParts, 'host' | 'labels'>]: StageParts[K] | null };

export interface Prism {
  id: string;
  layers: RefObject<Layers>;
}

/**
 * Puts a glass prism into `host`. Render PrismBack before the content of the host and PrismFront
 * after it. Values and words may change on any render, `place` is read once.
 */
export function usePrism(
  host: RefObject<HTMLElement | null>,
  labels: RefObject<HTMLElement | null>,
  place: (host: HTMLElement) => Placement,
  state: Partial<StageState> & Pick<StageState, 'values' | 'words'>
): Prism {
  const id = `prism-${useId().replace(/\W/g, '')}`;
  const layers = useRef<Layers>({
    rays: null,
    bars: null,
    glass: null,
    canvas: null,
    inside: null,
    front: null,
    clip: null,
    grip: null,
  });
  const latest = useRef<StageState>({ rest: REST, alive: true, speaking: false, ...state });
  const stage = useRef<ReturnType<typeof createPrismStage> | null>(null);

  useEffect(() => {
    if (!host.current) return;
    const made = createPrismStage(
      { ...(layers.current as StageParts), host: host.current, labels: labels.current },
      place,
      () => latest.current
    );
    stage.current = made;
    return () => made.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A still or reduced motion stage sleeps between changes, so every render wakes it.
  useEffect(() => {
    latest.current = { rest: REST, alive: true, speaking: false, ...state };
    stage.current?.request();
  });

  return { id, layers };
}

const FILL = 'pointer-events-none absolute inset-0 h-full w-full print:hidden';

/** The light on the page and the words on their way in. */
export function PrismBack({ prism: { layers } }: { prism: Prism }) {
  return (
    <svg aria-hidden="true" className={FILL}>
      <g
        ref={(el) => {
          layers.current.rays = el;
        }}
        className="isolate"
      />
      <path
        ref={(el) => {
          layers.current.bars = el;
        }}
        stroke="var(--text)"
        strokeWidth="2"
        fill="none"
      />
      {/* Only where WebGL is missing. */}
      <polygon
        ref={(el) => {
          layers.current.glass = el;
        }}
        fill="var(--surface)"
        stroke="var(--text)"
        strokeWidth="2"
      />
    </svg>
  );
}

export function PrismFront({ prism: { id, layers } }: { prism: Prism }) {
  return (
    <>
      <canvas
        ref={(el) => {
          layers.current.canvas = el;
        }}
        aria-hidden="true"
        className="pointer-events-none absolute hidden print:!hidden"
      />
      {/* Light inside the glass, and light that leaves through a face turned to the viewer. */}
      <svg aria-hidden="true" className={FILL}>
        <clipPath id={id}>
          <polygon
            ref={(el) => {
              layers.current.clip = el;
            }}
          />
        </clipPath>
        <g clipPath={`url(#${id})`}>
          <g
            ref={(el) => {
              layers.current.inside = el;
            }}
            className="isolate"
            opacity="0.55"
          />
          <g
            ref={(el) => {
              layers.current.front = el;
            }}
            className="isolate"
          />
        </g>
      </svg>
      {/* Grab and turn the prism. A finger moving up or down still scrolls the page. */}
      <div
        ref={(el) => {
          layers.current.grip = el;
        }}
        aria-hidden="true"
        className="absolute cursor-grab touch-pan-y select-none rounded-full active:cursor-grabbing"
      />
    </>
  );
}
