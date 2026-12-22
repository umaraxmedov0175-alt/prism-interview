import { afterEach, describe, expect, it, vi } from 'vitest';
import { siteUrl } from '@/lib/site-url';
import { isAdminEmail } from '@/lib/supabase/admin-access';

afterEach(() => vi.unstubAllEnvs());

describe('isAdminEmail', () => {
  it('allows only listed emails', () => {
    expect(isAdminEmail('A@example.com', 'b@example.com, a@example.com')).toBe(true);
    expect(isAdminEmail('a@example.com.evil.test', 'a@example.com')).toBe(false);
    expect(isAdminEmail(undefined, 'a@example.com')).toBe(false);
  });

  it('allows nobody when the list is empty', () => {
    expect(isAdminEmail('a@example.com', '')).toBe(false);
    expect(isAdminEmail('', ',')).toBe(false);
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
