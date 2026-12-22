# AI setup

Interview replies, feedback reports, and drills support Groq using server-side API calls.

1. Create a Groq key at https://console.groq.com/keys.
2. Set `GROQ_API_KEY` in `.env.local` for local development or in the deployment environment. Never use a `NEXT_PUBLIC_` variable for this key.
3. Set `GROQ_TEXT_MODEL=openai/gpt-oss-20b` (the default). You may select another compatible model available to your Groq account.
4. Configure Supabase authentication (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`). AI endpoints require a signed-in user whenever a provider key is present.
5. Restart the server or redeploy, sign in, and start an interview.

Groq takes priority over Gemini when both keys are present. Without either key, deterministic local practice remains available. Provider errors do not silently switch to another provider. Groq's free plan has request and token limits; it is not unlimited. See https://console.groq.com/docs/rate-limits.

Each signed-in user gets a daily allowance: 200 interviewer replies, 20 reports, and 50 drills. Migration `0007` enforces it across all server instances. Until that migration is applied, each instance counts on its own, so the limit is only approximate. Change the numbers in both `src/lib/ai/limits.ts` and `public.consume_ai_quota`.

Voice input and playback continue to use browser speech. Groq integration covers text generation, streaming interview replies, and JSON feedback; it does not establish a live audio connection.

## Supabase connection

The linked project is `lakprqtnrjgrfeweqxnl`. Set `NEXT_PUBLIC_SUPABASE_URL=https://lakprqtnrjgrfeweqxnl.supabase.co` and put its publishable key in `NEXT_PUBLIC_SUPABASE_ANON_KEY` (this variable accepts publishable keys too). No service-role key is needed for user sign-in, profile saving, or AI requests.

In Supabase Auth URL Configuration, set Site URL to the production website and allow the exact production `/auth/callback` URL plus `http://localhost:3000/auth/callback` for local development. Configure email delivery for magic links. Google login is hidden unless `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`; turn it on only after the Supabase Google provider is configured.

Onboarding writes authenticated profile settings to `profiles` using RLS. Interview history, stories, plans and saved questions are kept in account-specific browser storage and synchronized to `practice_items` (migration `0008`). Without that migration the app still works, but history stays in the browser. The older `sessions`, `reports` and `stories` tables are not used by the app.

Status on 22 December 2026: the live project has the tables from `0001`, `0002` and `0004` with RLS on and no policies. `0003`, `0005`, `0007` and `0008` still have to be applied, in that order. Without `0003`, profiles cannot be saved. `0006` creates file storage buckets, which the app does not use.
