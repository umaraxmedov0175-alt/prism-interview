import { createClient } from '@/lib/supabase/server';

// Local deterministic practice stays available without external services.
// A server AI key must never implicitly grant anonymous paid API access.
export async function checkAiAccess(): Promise<Response | null> {
  if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY) return null;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return Response.json({ error: 'AI practice requires authentication to be configured.' }, { status: 503 });
  }
  try {
    const client = await createClient();
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) return Response.json({ error: 'Sign in to use AI practice.' }, { status: 401 });
    return null;
  } catch {
    return Response.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503 });
  }
}
