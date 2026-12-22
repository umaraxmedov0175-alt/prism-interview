'use client';

interface MicBadgeProps {
  active: boolean;
}

export function MicBadge({ active }: MicBadgeProps) {
  if (!active) return null;

  return (
    <span
      role="status"
      aria-label="Microphone on"
      className="inline-flex items-center gap-1.5 rounded-[999px] border border-danger/30 bg-danger/10 px-2.5 py-0.5 text-xs font-medium text-danger"
    >
      <span className="h-2 w-2 animate-pulse rounded-full bg-danger" aria-hidden="true" />
      Mic on
    </span>
  );
}
