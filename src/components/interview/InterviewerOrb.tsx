'use client';

import { motion, useReducedMotion } from 'framer-motion';

interface InterviewerOrbProps {
  speaking: boolean;
  name?: string;
}

const RAYS = [
  ['var(--ray-red)', 'M26 21 60 6v7L26 22.6Z'],
  ['var(--ray-amber)', 'M26 22.6 60 13v7L26 24.2Z'],
  ['var(--ray-green)', 'M26 24.2 60 20v7L26 25.8Z'],
  ['var(--ray-blue)', 'M26 25.8 60 27v7L26 27.4Z'],
  ['var(--ray-violet)', 'M26 27.4 60 34v7L26 29Z'],
];

/** The interviewer is a prism. Its rays move while it speaks and rest while it listens. */
export function InterviewerOrb({ speaking, name = 'AI Interviewer' }: InterviewerOrbProps) {
  const still = useReducedMotion();
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 62 46" className="h-12 w-16 shrink-0 text-text" aria-hidden="true">
        {RAYS.map(([color, d], i) => (
          <motion.path
            key={color}
            d={d}
            fill={color}
            style={{ transformBox: 'view-box', transformOrigin: '26px 25px' }}
            initial={false}
            animate={{
              scaleX: speaking ? (still ? 1 : [0.55, 1, 0.7, 0.95, 0.55]) : 0.22,
            }}
            transition={
              speaking && !still
                ? { duration: 1.1 + i * 0.13, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.3 }
            }
          />
        ))}
        <path d="M22 4 44 42H0Z" fill="currentColor" />
      </svg>
      <div>
        <p className="font-semibold leading-tight text-text">{name}</p>
        <p className="text-sm text-text-muted">{speaking ? 'Speaking...' : 'Listening'}</p>
      </div>
    </div>
  );
}
