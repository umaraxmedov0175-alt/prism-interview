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
  vi.stubGlobal(
    'fetch',
    async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
            controller.close();
          },
        })
      )
  );
  let text = '';
  const stream = await createGroqClient('k').models.generateContentStream({
    model: 'test',
    contents: 'Hello',
  });
  for await (const chunk of stream) text += chunk.text;
  expect(text).toBe('Salom 👋');
});

it('hides provider details in errors', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const ask = () =>
    createGroqClient('k').models.generateContent({ model: 'test', contents: 'Hello' });
  vi.stubGlobal('fetch', async () => new Response('sensitive', { status: 429 }));
  await expect(ask()).rejects.toMatchObject({
    status: 429,
    message: expect.stringMatching(/wait a minute/),
  });
  vi.stubGlobal('fetch', async () => new Response('sensitive', { status: 401 }));
  await expect(ask()).rejects.toMatchObject({
    status: 502,
    message: expect.not.stringContaining('sensitive'),
  });
  vi.stubGlobal('fetch', async () => Response.json({ choices: [] }));
  await expect(ask()).rejects.toThrow(/no answer/);
});

it('uses the other model when the first is limited, and stops when the key is wrong', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const asked: string[] = [];
  const answers = (replies: Response[]) =>
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      asked.push(JSON.parse(String(init.body)).model);
      return replies.shift()!;
    });
  const ask = () =>
    createGroqClient('k').models.generateContent({ model: 'openai/gpt-oss-120b', contents: 'Hi' });

  answers([
    new Response('', { status: 429 }),
    Response.json({ choices: [{ message: { content: 'Hello' } }] }),
  ]);
  expect(await ask()).toEqual({ text: 'Hello', model: 'openai/gpt-oss-20b' });
  expect(asked).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);

  asked.length = 0;
  answers([new Response('', { status: 401 })]);
  await expect(ask()).rejects.toMatchObject({ status: 502 });
  expect(asked).toHaveLength(1);
});

it('says how long to wait when the daily limit is used up', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal(
    'fetch',
    async () => new Response('', { status: 429, headers: { 'retry-after': '18000' } })
  );
  await expect(
    createGroqClient('k').models.generateContent({ model: 'openai/gpt-oss-20b', contents: 'Hi' })
  ).rejects.toThrow(/about 5 hours/);
});

it('asks for a strict schema when one is given', async () => {
  let body: Record<string, unknown> = {};
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    body = JSON.parse(String(init.body));
    return Response.json({ choices: [{ message: { content: '{}' } }] });
  });
  await createGroqClient('k').models.generateContent({
    model: 'openai/gpt-oss-120b',
    contents: 'x'.repeat(20_000),
    config: { responseMimeType: 'application/json', responseJsonSchema: { type: 'object' } },
  });
  expect(body.response_format).toMatchObject({
    type: 'json_schema',
    json_schema: { strict: true },
  });
  expect(body.max_completion_tokens).toBeLessThan(2300);
});

it('asks for plain JSON when the schema is refused', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const formats: string[] = [];
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    formats.push(JSON.parse(String(init.body)).response_format.type);
    return formats.length === 1
      ? new Response('', { status: 400 })
      : Response.json({ choices: [{ message: { content: '{}' } }] });
  });
  const { model } = await createGroqClient('k').models.generateContent({
    model: 'openai/gpt-oss-120b',
    contents: 'Hi',
    config: { responseMimeType: 'application/json', responseJsonSchema: { type: 'object' } },
  });
  expect(formats).toEqual(['json_schema', 'json_object']);
  expect(model).toBe('openai/gpt-oss-120b');
});
