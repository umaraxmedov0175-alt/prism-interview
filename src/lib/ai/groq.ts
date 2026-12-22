import { AiProviderError } from './errors';

interface TextRequest {
  model: string;
  contents: string;
  config?: { systemInstruction?: string; temperature?: number; responseMimeType?: string };
}

export function createGroqClient(apiKey: string) {
  async function request(input: TextRequest, stream: boolean) {
    const json = input.config?.responseMimeType === 'application/json';
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(60000),
      body: JSON.stringify({
        model: input.model,
        messages: [
          { role: 'system', content: (input.config?.systemInstruction ?? 'You are a helpful interview coach.') + (json ? '\nReturn only a valid JSON object.' : '') },
          { role: 'user', content: input.contents },
        ],
        temperature: input.config?.temperature ?? 0.4,
        max_completion_tokens: json ? 4096 : 1024,
        // Reasoning tokens count towards the completion limit, so keep them short.
        ...(input.model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
        ...(json ? { response_format: { type: 'json_object' } } : {}),
        stream,
      }),
    });
    // Never return provider bodies: they may contain sensitive request details.
    if (!response.ok) {
      await response.body?.cancel();
      console.error(`Groq request failed (${response.status}).`);
      throw response.status === 429
        ? new AiProviderError('The AI rate limit was reached. Please wait a minute and try again.', 429)
        : new AiProviderError('The AI service is unavailable right now. Please try again.', 502);
    }
    return response;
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
        if (done && buffer) { lines.push(buffer); buffer = ''; }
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

  return { models: {
    async generateContent(input: TextRequest): Promise<{text: string}> {
      const response = await request(input, false);
      const data = await response.json();
      const text = data.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text.trim()) throw new Error('Groq returned no answer. Please retry.');
      return { text };
    },
    async generateContentStream(input: TextRequest) {
      return readStream(await request(input, true));
    },
  } };
}
