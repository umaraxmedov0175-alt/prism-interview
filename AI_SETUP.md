# AI setup

Interview replies, feedback reports, and drills support Groq using server-side API calls.

1. Create a Groq key at https://console.groq.com/keys.
2. Set `GROQ_API_KEY` in `.env.local` for local development or in the deployment environment. Never use a `NEXT_PUBLIC_` variable for this key.
3. Optional: `GROQ_TEXT_MODEL` changes the model for interview replies (default `openai/gpt-oss-20b`), and `GROQ_GRADING_MODEL` the one for reports and drills (default `openai/gpt-oss-120b`).
4. Configure Supabase authentication (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`). AI endpoints require a signed-in user whenever a provider key is present.
5. Restart the server or redeploy, sign in, and start an interview.

Open `/api/health` to check the key. `ai` is `ok`, `off` (no key), `key-rejected`, `model-missing` or `unreachable`. The answer is remembered for five minutes.

Groq takes priority over Gemini when both keys are present. Without either key, deterministic local practice remains available.

Groq's limits apply to the whole site, not to each visitor. On 23 December 2026 Groq listed 10 requests a minute, 100 requests a day and 8,000 tokens a minute for each of the two models: https://console.groq.com/docs/rate-limits. To make this last:

- Greetings and goodbyes, and all one-way interviews, do not use AI.
- When one model is limited or unavailable, the other one answers.
- When both are, the interview goes on with the planned questions. Reports and drills show an error that says when to try again.

Each signed-in user gets a daily allowance: 40 interviewer replies (about four interviews), 5 reports, and 10 drills. After 40 replies, interviews go on with the planned questions. The database function `public.consume_ai_quota` enforces the numbers across all server instances. To change them, edit `src/lib/ai/limits.ts` and add a migration like `lower_daily_ai_limits`.

Voice input and playback continue to use browser speech. Groq integration covers text generation, streaming interview replies, and JSON feedback; it does not establish a live audio connection.

## Supabase connection

The linked project is `lakprqtnrjgrfeweqxnl`. Set `NEXT_PUBLIC_SUPABASE_URL=https://lakprqtnrjgrfeweqxnl.supabase.co` and put its publishable key in `NEXT_PUBLIC_SUPABASE_ANON_KEY` (this variable accepts publishable keys too). No service-role key is needed for user sign-in, profile saving, or AI requests.

In Supabase Auth URL Configuration, set Site URL to the production website and allow the exact production `/auth/callback` URL plus `http://localhost:3000/auth/callback` for local development. People register with an email and a password, and no emails are sent. For this, "Confirm email" must be off under Authentication, Sign In / Providers. Emails are therefore not proven to belong to the account holder, so `/admin` uses `ADMIN_USER_IDS` (Supabase user ids), not emails. Google login is hidden unless `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`; turn it on only after the Supabase Google provider is configured, and first decide how to handle password accounts that already use the same email.

Onboarding writes authenticated profile settings to `profiles` using RLS. Interview history, stories, plans and saved questions are kept in account-specific browser storage and synchronized to `practice_items` (migration `practice_history_and_account_deletion`). Without that migration the app still works, but history stays in the browser. The older `sessions`, `reports` and `stories` tables are not used by the app.

Every migration in `supabase/migrations` is applied to the live project and is in its history. See `supabase/README.md` before adding one.
