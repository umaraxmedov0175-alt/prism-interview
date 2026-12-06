import { safeReturnPath } from '@/lib/supabase/redirect';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeReturnPath(searchParams.get('next'));
  const destination = new URL(next, origin);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('onboarding_done')
          .eq('user_id', user.id)
          .single();

        if (!profile || !profile.onboarding_done) {
          const onboarding = new URL('/onboarding', origin);
          onboarding.searchParams.set('next', next);
          return NextResponse.redirect(onboarding);
        }
      }

      return NextResponse.redirect(destination);
    }
  }

  return NextResponse.redirect(`${origin}/auth/login?error=auth_callback_failed`);
}
