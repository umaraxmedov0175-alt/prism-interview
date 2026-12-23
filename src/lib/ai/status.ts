import { getTextModel } from './client';

export type AiStatus =
  'off' | 'ok' | 'key-rejected' | 'model-missing' | 'unreachable' | 'unchecked';

const CACHE_MS = 5 * 60_000;
let cached: { at: number; status: AiStatus } | null = null;

/** Whether the AI key works. Lists models, which does not use up the AI limit. */
export async function getAiStatus(now = Date.now()): Promise<AiStatus> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return process.env.GEMINI_API_KEY ? 'unchecked' : 'off';
  if (cached && now - cached.at < CACHE_MS) return cached.status;
  cached = { at: now, status: await checkGroq(key) };
  return cached.status;
}

async function checkGroq(key: string): Promise<AiStatus> {
  try {
    const response = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (response.status === 401 || response.status === 403) return 'key-rejected';
    if (!response.ok) return 'unreachable';
    const { data } = (await response.json()) as { data: Array<{ id: string }> };
    const wanted = [getTextModel('chat'), getTextModel('grading')];
    return wanted.every((id) => data.some((m) => m.id === id)) ? 'ok' : 'model-missing';
  } catch {
    return 'unreachable';
  }
}
