'use client';

import { authErrorCode, authErrorMessage } from '@/lib/supabase/auth-errors';
import { safeReturnPath } from '@/lib/supabase/redirect';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Mail, ArrowLeft } from 'lucide-react';

const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'sent' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [linkSession, setLinkSession] = useState<{
    access_token: string;
    refresh_token: string;
    email: string;
  } | null>(null);

  useEffect(() => {
    // Some Supabase links put the session in the address (#access_token=...). Anyone can make
    // such a link, so ask first: otherwise it could sign people in to somebody else's account.
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const errorCode =
      authErrorCode(new URLSearchParams(window.location.search)) ?? authErrorCode(hashParams);
    if (errorCode) {
      setStatus('error');
      setErrorMsg(authErrorMessage(errorCode));
    }

    const access_token = hashParams.get('access_token');
    const refresh_token = hashParams.get('refresh_token');
    if (access_token && refresh_token) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      void createClient()
        .auth.getUser(access_token)
        .then(({ data, error }) => {
          if (error || !data.user?.email) {
            setStatus('error');
            setErrorMsg('This sign-in link is not valid anymore. Please request a new one.');
          } else {
            setLinkSession({ access_token, refresh_token, email: data.user.email });
          }
        });
    }
  }, []);

  async function handleLinkSession() {
    if (!linkSession) return;
    setStatus('loading');
    const { access_token, refresh_token } = linkSession;
    const { error } = await createClient().auth.setSession({ access_token, refresh_token });
    if (error) {
      setLinkSession(null);
      setStatus('error');
      setErrorMsg(authErrorMessage(error.code));
      return;
    }
    window.location.href = safeReturnPath(new URLSearchParams(window.location.search).get('next'));
  }

  function callbackUrl() {
    const url = new URL('/auth/callback', window.location.origin);
    url.searchParams.set(
      'next',
      safeReturnPath(new URLSearchParams(window.location.search).get('next'))
    );
    return url.toString();
  }

  async function handleGoogleLogin() {
    setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl(),
        },
      });
      if (error) throw error;
    } catch {
      setStatus('error');
      setErrorMsg('Could not start Google sign-in. Try again.');
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: callbackUrl(),
        },
      });
      if (error) {
        setStatus('error');
        setErrorMsg(authErrorMessage(error.code));
        return;
      }
      setStatus('sent');
    } catch {
      setStatus('error');
      setErrorMsg('Could not send the sign-in link. Check your connection and try again.');
    }
  }

  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-2">
      <div
        aria-hidden="true"
        className="hidden bg-[linear-gradient(var(--ray-red)_0_20%,var(--ray-amber)_20%_40%,var(--ray-green)_40%_60%,var(--ray-blue)_60%_80%,var(--ray-violet)_80%)] [clip-path:polygon(0_0,72%_0,100%_100%,0_100%)] lg:block"
      />
      <div className="mx-auto flex w-full max-w-md flex-col justify-center space-y-6 px-4 py-12">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        <Card>
          <CardHeader>
            <CardTitle className="display text-4xl">Sign in to Prism: Interview</CardTitle>
            <CardDescription>
              {googleEnabled
                ? 'No passwords stored. Continue with Google or a one-time email link.'
                : 'No passwords stored. We email you a one-time sign-in link.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {linkSession && (
              <div className="space-y-3 border border-border bg-surface p-4 text-sm text-text">
                <p>
                  This link signs you in as{' '}
                  <span className="font-mono font-medium">{linkSession.email}</span>. Continue only
                  if this is your email address.
                </p>
                <Button type="button" onClick={handleLinkSession} disabled={status === 'loading'}>
                  Continue as {linkSession.email}
                </Button>
              </div>
            )}

            {googleEnabled && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={handleGoogleLogin}
                  disabled={status === 'loading'}
                >
                  Continue with Google
                </Button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-border" />
                  <span className="mx-3 shrink text-xs text-text-muted">or</span>
                  <div className="flex-grow border-t border-border" />
                </div>
              </>
            )}

            {status === 'sent' ? (
              <div className="space-y-3">
                <p
                  role="status"
                  className="border border-success/30 bg-success/10 p-4 text-sm text-text"
                >
                  Check your inbox at <span className="font-mono font-medium">{email}</span> for
                  your sign-in link. Open it in this browser. If it does not arrive in a few
                  minutes, check your spam folder.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setStatus('idle')}
                >
                  Change email or send again
                </Button>
              </div>
            ) : (
              <form onSubmit={handleMagicLink} className="space-y-3">
                <label htmlFor="email" className="block text-xs font-medium text-text">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full border border-border bg-bg px-3 text-sm text-text placeholder:text-text-muted"
                />
                <Button type="submit" className="w-full" disabled={status === 'loading'}>
                  <Mail className="h-4 w-4" />
                  Send magic link
                </Button>
              </form>
            )}

            {status === 'error' && (
              <p role="alert" className="text-xs text-danger">
                {errorMsg}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
