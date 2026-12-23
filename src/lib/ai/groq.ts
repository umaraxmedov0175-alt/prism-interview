import { AiProviderError } from './errors';

/** Free-plan limits are counted per model, so a second model doubles what the site can do. */
export const GROQ_CHAT_MODEL = 'openai/gpt-oss-20b';
export const GROQ_JSON_MODEL = 'openai/gpt-oss-120b';

const TOKENS_PER_MINUTE = 8000;
const CHARS_PER_TOKEN = 3.5;

interface TextRequest {
  model: string;
  contents: string;
  config?: {
    systemInstruction?: string;
    temperature?: number;
    responseMimeType?: string;
    responseJsonSchema?: unknown;
  };
}

function buildBody(input: TextRequest, model: string, stream: boolean, useSchema: boolean) {
  const json = input.config?.responseMimeType === 'application/json';
  const isGptOss = model.startsWith('openai/gpt-oss');
  const schema = useSchema && isGptOss ? input.config?.responseJsonSchema : undefined;
  const system =
    (input.config?.systemInstruction ?? 'You are a helpful interview coach.') +
    (json ? '\nReturn only a valid JSON object.' : '');
  // Prompt and answer share one per-minute allowance, so a long prompt leaves less for the answer.
  const promptTokens = Math.ceil((system.length + input.contents.length) / CHARS_PER_TOKEN);
  const jsonTokens = Math.max(2048, Math.min(4096, TOKENS_PER_MINUTE - promptTokens));

  return JSON.stringify({
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: input.contents },
    ],
    temperature: input.config?.temperature ?? 0.4,
    max_completion_tokens: json ? jsonTokens : 1024,
    // Reasoning tokens count towards the completion limit, so keep them short.
    ...(isGptOss ? { reasoning_effort: 'low' } : {}),
    ...(json
      ? {
          response_format: schema
            ? { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema } }
            : { type: 'json_object' },
        }
      : {}),
    stream,
  });
}

function limitMessage(retryAfter: string | null): string {
  const seconds = Number(retryAfter);
  if (!seconds || seconds <= 120) {
    return 'The AI is busy right now. Please wait a minute and try again.';
  }
  const minutes = Math.ceil(seconds / 60);
  const wait = minutes < 90 ? `${minutes} minutes` : `${Math.ceil(minutes / 60)} hours`;
  return `The site has used up its AI limit for now. Please try again in about ${wait}.`;
}

export function createGroqClient(apiKey: string) {
  /** Ask the wanted model first, then the other one if it is limited, removed or down. */
  async function request(input: TextRequest, stream: boolean) {
    const models = [...new Set([input.model, GROQ_CHAT_MODEL, GROQ_JSON_MODEL])];
    let failure = new AiProviderError(
      'The AI service is unavailable right now. Please try again.',
      502
    );

    let useSchema = true;
    for (let i = 0; i < models.length; i++) {
      const model = models[i];
      let response: Response;
      try {
        response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(30_000),
          body: buildBody(input, model, stream, useSchema),
        });
      } catch (err) {
        console.error(`Groq did not answer (${model}).`, err instanceof Error ? err.name : '');
        continue;
      }
      if (response.ok) return { response, model };

      // Never return provider bodies: they may contain sensitive request details.
      await response.body?.cancel();
      console.error(`Groq request failed (${response.status}, ${model}).`);
      if (response.status === 400 && useSchema && input.config?.responseJsonSchema) {
        // The schema was refused or could not be met. Ask the same model for plain JSON.
        useSchema = false;
        i--;
        continue;
      }
      if (response.status === 401 || response.status === 403) break;
      if (response.status === 429) {
        failure = new AiProviderError(limitMessage(response.headers.get('retry-after')), 429);
      }
    }
    throw failure;
  }

  async function* readStream(response: Response): AsyncGenerator<{ text: string }> {
    if (!response.body) throw new Error('Groq returned an empty stream.');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        if (done && buffer) {
          lines.push(buffer);
          buffer = '';
        }
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (data === '[DONE]') return;
          if (!data) continue;
          const event = JSON.parse(data);
          if (event.error) throw new Error('Groq stream failed. Please retry.');
          const text = event.choices?.[0]?.delta?.content;
          if (typeof text === 'string' && text) yield { text };
        }
        if (done) break;
      }
    } finally {
      await reader.cancel();
      reader.releaseLock();
    }
  }

  return {
    models: {
      async generateContent(input: TextRequest): Promise<{ text: string; model: string }> {
        const { response, model } = await request(input, false);
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content;
        if (typeof text !== 'string' || !text.trim())
          throw new Error('Groq returned no answer. Please retry.');
        return { text, model };
      },
      async generateContentStream(input: TextRequest) {
        return readStream((await request(input, true)).response);
      },
    },
  };
}
