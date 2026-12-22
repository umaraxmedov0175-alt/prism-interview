'use client';

import { useRef, type ReactNode } from 'react';
import { BEAM_SLOPE, targetOf, type Angles, type Placement } from '@/lib/prism/stage';
import { cn } from '@/lib/utils';
import { PrismBack, PrismFront, usePrism } from './use-prism';

const FULL = [1, 1, 1, 1, 1];

interface Spot {
  /** Centre of the prism, as a share of the box. */
  x: number;
  y: number;
  /** Size as a share of the height, and the most it may take of the width. */
  size: number;
  most?: number;
}

export interface LightLabel {
  name: string;
  reading: string;
}

interface PrismLightProps {
  /** These words shape the light that goes in. */
  words: string;
  /** How much of each colour comes out, 0 to 1. Red first. Null takes the colour out. */
  values?: Array<number | null>;
  labels?: LightLabel[];
  rest?: Angles;
  alive?: boolean;
  speaking?: boolean;
  at?: Spot;
  /** Used while the box is narrower than 640 pixels. */
  atNarrow?: Spot;
  className?: string;
  children?: ReactNode;
}

const CENTRE: Spot = { x: 0.4, y: 0.5, size: 1.1, most: 0.6 };

/** A box with a glass prism in it. Words go in from the lower left, light leaves to the right. */
export function PrismLight({
  words,
  values = FULL,
  labels,
  rest,
  alive,
  speaking,
  at = CENTRE,
  atNarrow = at,
  className,
  children,
}: PrismLightProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDListElement>(null);

  const prism = usePrism(
    hostRef,
    labelsRef,
    (host): Placement => {
      const { width, height } = host.getBoundingClientRect();
      const spot = width < 640 ? atNarrow : at;
      const size = Math.min(height * spot.size, width * (spot.most ?? 1));
      const glass = { x: width * spot.x, y: height * spot.y, size };
      // The words start where the slope of the beam meets the edge of the box.
      const [x, y] = targetOf(glass);
      const run = Math.min(x, (height - y) / BEAM_SLOPE);
      return { prism: glass, source: [x - run, y + run * BEAM_SLOPE] };
    },
    {
      values,
      words,
      ...(rest && { rest }),
      ...(alive !== undefined && { alive }),
      ...(speaking !== undefined && { speaking }),
    }
  );

  return (
    <div ref={hostRef} className={cn('relative isolate overflow-hidden', className)}>
      <PrismBack prism={prism} />
      {children}
      {labels && (
        <dl ref={labelsRef} className="absolute inset-y-3 right-3 grid grid-rows-5 sm:right-5">
          {labels.map((label) => (
            <div
              key={label.name}
              className="flex gap-2 self-center justify-self-end bg-text px-2.5 py-1 text-sm text-bg"
            >
              <dt>{label.name}</dt>
              <dd className="figure">{label.reading}</dd>
            </div>
          ))}
        </dl>
      )}
      <PrismFront prism={prism} />
    </div>
  );
}
