# Database changes

- Files in `migrations/` are named `<timestamp>_<name>.sql`. Each timestamp must match a version in the live project's history (`supabase_migrations.schema_migrations`), or Supabase's GitHub check fails.
- Create new ones with `supabase migration new <name>`. Supabase's GitHub integration can run new files on the live database when they reach `main`, so review them as you would a release.
- Do not run changes by hand in the SQL editor. If you must, add the same version and name to the history afterwards.
- `20261206140210` to `20261206140240` were run by hand on 22 December 2026 and added to the history afterwards.
