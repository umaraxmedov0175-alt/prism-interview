export type AiKind = 'chat' | 'report' | 'drill';

// Keep in step with public.consume_ai_quota in supabase/migrations (lower_daily_ai_limits).
export const DAILY_AI_LIMITS: Record<AiKind, number> = { chat: 40, report: 5, drill: 10 };

const counts = new Map<string, number>();
let countsDay = '';

/** Per-instance limiter. A backstop only: serverless instances do not share it. */
export function consumeLocalQuota(userId: string, kind: AiKind, now = new Date()): boolean {
  const day = now.toISOString().slice(0, 10);
  if (day !== countsDay) {
    counts.clear();
    countsDay = day;
  }
  const key = `${userId}:${kind}`;
  const used = counts.get(key) ?? 0;
  if (used >= DAILY_AI_LIMITS[kind]) return false;
  counts.set(key, used + 1);
  return true;
}
