import type { ZodType, ZodTypeDef } from 'zod';
import { AiProviderError } from '@/lib/ai/errors';

const MAX_BODY_CHARS = 200_000;

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

/** Read and validate a JSON body. The size check runs before the schema sees anything. */
export async function readJson<T>(
  request: Request,
  schema: ZodType<T, ZodTypeDef, unknown>
): Promise<T> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_CHARS * 4) {
    throw new RequestError('This request is too large.', 413);
  }
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) throw new RequestError('This request is too large.', 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new RequestError('The request was not valid JSON.', 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join('.') || 'request';
    throw new RequestError(`Please check this field and try again: ${field}.`, 400);
  }
  return parsed.data;
}

/** Turn any failure into a response without exposing internals. */
export function errorResponse(err: unknown, fallback: string): Response {
  if (err instanceof RequestError || err instanceof AiProviderError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  console.error(fallback, err);
  return Response.json({ error: fallback }, { status: 500 });
}
