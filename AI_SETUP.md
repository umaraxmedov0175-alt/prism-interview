# AI setup

Interview replies, feedback reports, and drills support Groq using server-side API calls.

1. Create a Groq key at https://console.groq.com/keys.
2. Set `GROQ_API_KEY` in `.env.local` for local development or in the deployment environment. Never use a `NEXT_PUBLIC_` variable for this key.
3. Set `GROQ_TEXT_MODEL=openai/gpt-oss-20b` (the default). You may select another compatible model available to your Groq account.
4. Configure Supabase authentication (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`). AI endpoints require a signed-in user whenever a provider key is present.
5. Restart the server or redeploy, sign in, and start an interview.

Groq takes priority over Gemini when both keys are present. Without either key, deterministic local practice remains available. Provider errors do not silently switch to another provider. Groq's free plan has request and token limits; it is not unlimited. See https://console.groq.com/docs/rate-limits.

Voice input and playback continue to use browser speech. Groq integration covers text generation, streaming interview replies, and JSON feedback; it does not establish a live audio connection.
