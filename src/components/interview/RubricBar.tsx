interface RubricBarProps {
  dimension: string;
  weight: number;
  score: number;
  evidenceQuote: string;
}

export function RubricBar({ dimension, weight, score, evidenceQuote }: RubricBarProps) {
  const colorClass = score >= 4 ? 'bg-success' : score === 3 ? 'bg-warning' : 'bg-danger';

  return (
    <div className="space-y-1.5 border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium text-text">
          {dimension} <span className="text-xs font-normal text-text-muted">({weight}%)</span>
        </span>
        <span className="figure text-text">{score} / 5</span>
      </div>
      <div className="h-3 w-full bg-border">
        <div className={`h-full ${colorClass}`} style={{ width: `${(score / 5) * 100}%` }} />
      </div>
      {evidenceQuote && (
        <p className="voice text-[17px] leading-snug text-text">“{evidenceQuote}”</p>
      )}
    </div>
  );
}
