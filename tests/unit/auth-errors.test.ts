import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { authErrorCode, authErrorMessage } from '@/lib/supabase/auth-errors';

it('never shows text from the address bar', () => {
  for (const bad of ['Call 555-0100 to unlock your account', 'constructor', '', null, undefined]) {
    expect(authErrorMessage(bad)).toBe(
      'We could not sign you in. Request a new link and try again.'
    );
  }
});

it('explains expired links and links opened in another browser', () => {
  expect(authErrorMessage('otp_expired')).toMatch(/expired/);
  expect(authErrorMessage('pkce_code_verifier_not_found')).toMatch(/same browser/);
});

it('prefers the specific error code', () => {
  const params = new URLSearchParams('error=access_denied&error_code=otp_expired');
  expect(authErrorCode(params)).toBe('otp_expired');
  expect(authErrorCode(new URLSearchParams('next=/app'))).toBeNull();
});

it('gives every migration a unique timestamp version, as the live history does', () => {
  const versions = readdirSync('supabase/migrations').map((file) => file.split('_')[0]);
  for (const version of versions) expect(version).toMatch(/^\d{14}$/);
  expect(new Set(versions).size).toBe(versions.length);
});
