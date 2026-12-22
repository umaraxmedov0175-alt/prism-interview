import { expect, it } from 'vitest';
import { safeReturnPath } from '@/lib/supabase/redirect';

it('keeps auth return paths on the application origin', () => {
  for (const bad of [null, 'https://evil.example/', '//evil.example', '/\\evil.example', '/\n/evil.example']) {
    expect(safeReturnPath(bad)).toBe('/app');
  }
  expect(safeReturnPath('/app/practice/new?track=consulting')).toBe('/app/practice/new?track=consulting');
});
