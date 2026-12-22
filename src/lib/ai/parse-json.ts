/** Parse a model reply, tolerating a Markdown code fence around the JSON. */
export function parseModelJson(text: string | undefined): unknown {
  const raw = (text ?? '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(raw);
}
