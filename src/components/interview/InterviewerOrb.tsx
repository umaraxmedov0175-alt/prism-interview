import { PrismLight } from '@/components/prism/PrismLight';

interface InterviewerOrbProps {
  speaking: boolean;
  name?: string;
}

const SPEAKING = [1, 1, 1, 1, 1];
const LISTENING = [0.12, 0.12, 0.12, 0.12, 0.12];

/** The interviewer is a prism. Its light swells while it speaks and rests while it listens. */
export function InterviewerOrb({ speaking, name = 'AI Interviewer' }: InterviewerOrbProps) {
  return (
    <div className="flex items-center gap-4">
      <PrismLight
        words={name}
        values={speaking ? SPEAKING : LISTENING}
        speaking={speaking}
        alive={false}
        at={{ x: 0.42, y: 0.52, size: 1.45 }}
        className="h-20 w-32 shrink-0 bg-surface"
      />
      <div>
        <p className="font-semibold leading-tight text-text">{name}</p>
        <p className="text-sm text-text-muted">{speaking ? 'Speaking...' : 'Listening'}</p>
      </div>
    </div>
  );
}
