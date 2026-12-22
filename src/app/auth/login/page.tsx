'use client';

import { authErrorCode, authErrorMessage } from '@/lib/supabase/auth-errors';
import { safeReturnPath } from '@/lib/supabase/redirect';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { LightPage } from '@/components/prism/LightPage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft } from 'lucide-react';

const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true';

type Mode = 'sign-in' | 'sign-up';

const TABS: { mode: Mode; label: string }[] = [
  { mode: 'sign-in', label: 'Sign in' },
  { mode: 'sign-up', label: 'Create account' },
];

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const signingUp = mode === 'sign-up';

  useEffect(() => {
    const errorCode =
      authErrorCode(new URLSearchParams(window.location.search)) ??
      authErrorCode(new URLSearchParams(window.location.hash.slice(1)));
    if (errorCode) setErrorMsg(authErrorMessage(errorCode));
  }, []);

  const nextPath = () => safeReturnPath(new URLSearchParams(window.location.search).get('next'));

  async function handleGoogleLogin() {
    setLoading(true);
    setErrorMsg('');
    try {
      const callback = new URL('/auth/callback', window.location.origin);
      callback.searchParams.set('next', nextPath());
      const { error } = await createClient().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: callback.toString() },
      });
      if (error) throw error;
    } catch {
      setErrorMsg('Could not start Google sign-in. Try again.');
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    try {
      const { auth } = createClient();
      const credentials = { email: email.trim(), password };
      const { data, error } = signingUp
        ? await auth.signUp(credentials)
        : await auth.signInWithPassword(credentials);
      if (error || !data.session) {
        // Sign-up without a session means Supabase still wants the email confirmed.
        setErrorMsg(authErrorMessage(error ? error.code : 'email_not_confirmed'));
        setLoading(false);
        return;
      }
      // Full page load, so the server sees the new session.
      const next = nextPath();
      window.location.assign(signingUp ? `/onboarding?${new URLSearchParams({ next })}` : next);
    } catch {
      setErrorMsg('Could not reach the server. Check your connection and try again.');
      setLoading(false);
    }
  }

  return (
    <LightPage words={email || 'Sign in to Prism Interview'}>
      <div className="space-y-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 bg-text px-2.5 py-1 text-sm text-bg underline-offset-4 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        <Card>
          <CardHeader>
            <CardTitle as="h1" className="display text-4xl">
              Sign in to Prism: Interview
            </CardTitle>
            <CardDescription>
              {signingUp
                ? 'Choose an email and a password. We do not send you any emails.'
                : 'Welcome back. Use the email and password of your account.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {googleEnabled && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={handleGoogleLogin}
                  disabled={loading}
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

            <div className="grid grid-cols-2 border border-border">
              {TABS.map((tab) => (
                <button
                  key={tab.mode}
                  type="button"
                  aria-pressed={mode === tab.mode}
                  onClick={() => {
                    setMode(tab.mode);
                    setErrorMsg('');
                  }}
                  className={`h-10 text-sm font-medium ${
                    mode === tab.mode ? 'bg-text text-bg' : 'text-text-muted hover:text-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <label htmlFor="email" className="block text-xs font-medium text-text">
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full border border-border bg-bg px-3 text-sm text-text placeholder:text-text-muted"
              />
              <label htmlFor="password" className="block text-xs font-medium text-text">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete={signingUp ? 'new-password' : 'current-password'}
                required
                minLength={signingUp ? 8 : undefined}
                aria-describedby={signingUp ? 'password-help' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 w-full border border-border bg-bg px-3 text-sm text-text"
              />
              {signingUp && (
                <p id="password-help" className="text-xs text-text-muted">
                  At least 8 characters. Save it somewhere safe: we cannot email you a new one.
                </p>
              )}
              <Button type="submit" className="w-full" disabled={loading}>
                {signingUp ? 'Create my account' : 'Sign in to my account'}
              </Button>
            </form>

            {errorMsg && (
              <p role="alert" className="text-xs text-danger">
                {errorMsg}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </LightPage>
  );
}
