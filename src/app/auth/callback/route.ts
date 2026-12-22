import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { authErrorCode } from '@/lib/supabase/auth-errors';
import { safeReturnPath } from '@/lib/supabase/redirect';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = safeReturnPath(searchParams.get('next'));
  const destination = new URL(next, origin);

  const supabase = await createClient();
  let authError: string | null = null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) authError = error.code ?? 'unknown';
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (error) authError = error.code ?? 'unknown';
  } else {
    authError = authErrorCode(searchParams) ?? 'missing_code';
  }

  if (!authError) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('onboarding_done')
        .eq('user_id', user.id)
        .maybeSingle();

      // If profiles cannot be read, onboarding could not be saved either, so let people in.
      if (!profileError && !profile?.onboarding_done) {
        const onboarding = new URL('/onboarding', origin);
        onboarding.searchParams.set('next', next);
        return NextResponse.redirect(onboarding);
      }
    }

    return NextResponse.redirect(destination);
  }

  const loginUrl = new URL('/auth/login', origin);
  loginUrl.searchParams.set('error', authError);
  loginUrl.searchParams.set('next', next);
  return NextResponse.redirect(loginUrl);
}
