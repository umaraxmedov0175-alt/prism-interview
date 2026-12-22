import { Badge } from '@/components/ui/badge';

interface ScoreRingProps {
  score: number;
  hireSignal: string;
}

/** The overall score, with the spectrum opened as far as the score goes. */
export function ScoreRing({ score, hireSignal }: ScoreRingProps) {
  const variant = score >= 70 ? 'success' : score >= 50 ? 'warning' : 'danger';

  return (
    <div className="space-y-4">
      <p className="figure text-[6.5rem] leading-[0.8] text-text">
        {score}
        <span className="ml-1.5 text-base tracking-normal text-text-muted">/ 100</span>
      </p>
      <div className="h-3 bg-border" aria-hidden="true">
        <div
          className="h-full bg-[image:var(--spectrum)]"
          style={{ clipPath: `inset(0 ${100 - score}% 0 0)` }}
        />
      </div>
      <p className="flex items-center gap-2 text-sm text-text-muted">
        Hire signal <Badge variant={variant}>{hireSignal}</Badge>
      </p>
    </div>
  );
}
