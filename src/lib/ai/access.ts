import { createClient } from '@/lib/supabase/server';
import { consumeLocalQuota, type AiKind } from '@/lib/ai/limits';

const limitReached = () =>
  Response.json(
    { error: 'You have reached today’s AI practice limit. It resets at midnight UTC.' },
    { status: 429 }
  );

// Local deterministic practice stays available without external services.
// A server AI key must never implicitly grant anonymous or unlimited paid API access.
export async function checkAiAccess(kind: AiKind): Promise<Response | null> {
  if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY) return null;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return Response.json({ error: 'AI practice requires authentication to be configured.' }, { status: 503 });
  }
  try {
    const client = await createClient();
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) return Response.json({ error: 'Sign in to use AI practice.' }, { status: 401 });

    if (!consumeLocalQuota(user.id, kind)) return limitReached();

    const quota = await client.rpc('consume_ai_quota', { p_kind: kind });
    if (quota.error) {
      // PGRST202: the ai_quota_and_profile_privileges migration is not applied yet. The local limiter still applies.
      if (quota.error.code !== 'PGRST202') throw quota.error;
      console.warn('consume_ai_quota is missing. Apply the ai_quota_and_profile_privileges migration to share AI limits.');
    } else if (quota.data !== true) {
      return limitReached();
    }
    return null;
  } catch {
    return Response.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503 });
  }
}
