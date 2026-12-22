import { afterEach, expect, it, vi } from 'vitest';
import { createGroqClient } from '@/lib/ai/groq';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('requests JSON without exposing the key', async () => {
  let body: Record<string, unknown> = {};
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(options.headers).toMatchObject({ Authorization: 'Bearer test-key' });
    body = JSON.parse(String(options.body));
    return Response.json({ choices: [{ message: { content: '{"score":4}' } }] });
  });
  const response = await createGroqClient('test-key').models.generateContent({
    model: 'openai/gpt-oss-20b',
    contents: 'Grade answer',
    config: { responseMimeType: 'application/json' },
  });
  expect(JSON.parse(response.text).score).toBe(4);
  expect(body.response_format).toEqual({ type: 'json_object' });
  expect(JSON.stringify(body)).not.toContain('test-key');
});

it('decodes byte-fragmented streams', async () => {
  const bytes = new TextEncoder().encode(
    'data: {"choices":[{"delta":{"content":"Salom 👋"}}]}\r\n\r\ndata: [DONE]\n'
  );
  vi.stubGlobal('fetch', async () =>
    new Response(new ReadableStream({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      },
    }))
  );
  let text = '';
  const stream = await createGroqClient('k').models.generateContentStream({ model: 'test', contents: 'Hello' });
  for await (const chunk of stream) text += chunk.text;
  expect(text).toBe('Salom 👋');
});

it('hides provider details in errors', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const ask = () => createGroqClient('k').models.generateContent({ model: 'test', contents: 'Hello' });
  vi.stubGlobal('fetch', async () => new Response('sensitive', { status: 429 }));
  await expect(ask()).rejects.toMatchObject({ status: 429, message: expect.stringMatching(/rate limit/) });
  vi.stubGlobal('fetch', async () => new Response('sensitive', { status: 401 }));
  await expect(ask()).rejects.toMatchObject({ status: 502, message: expect.not.stringContaining('sensitive') });
  vi.stubGlobal('fetch', async () => Response.json({ choices: [] }));
  await expect(ask()).rejects.toThrow(/no answer/);
});
