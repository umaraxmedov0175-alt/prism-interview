import { afterEach, describe, expect, it, vi } from 'vitest';
import { siteUrl } from '@/lib/site-url';
import { isAdminUser } from '@/lib/supabase/admin-access';

afterEach(() => vi.unstubAllEnvs());

describe('isAdminUser', () => {
  it('allows only listed users', () => {
    expect(isAdminUser('id-a', 'id-b, id-a')).toBe(true);
    expect(isAdminUser('id-a2', 'id-a')).toBe(false);
    expect(isAdminUser(undefined, 'id-a')).toBe(false);
  });

  it('allows nobody when the list is empty', () => {
    expect(isAdminUser('id-a', '')).toBe(false);
    expect(isAdminUser('', ',')).toBe(false);
  });
});

describe('siteUrl', () => {
  it('uses the configured address, then the Vercel domain', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.com/');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'project.example.app');
    expect(siteUrl()).toBe('https://example.com');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    expect(siteUrl()).toBe('https://project.example.app');
  });
});
