-- 0007_ai_quota_and_profile_privileges.sql
-- 1. Users may edit their profile, but not their billing plan.
-- The "Users manage own profile" policy limits rows; these grants limit columns.
revoke all on public.profiles from anon;
revoke insert, update, truncate on public.profiles from authenticated;
grant insert (user_id, full_name, target_role, level, target_companies, interview_date, ui_language, interview_language, onboarding_done)
  on public.profiles to authenticated;
grant update (user_id, full_name, target_role, level, target_companies, interview_date, ui_language, interview_language, onboarding_done)
  on public.profiles to authenticated;

-- 2. Daily AI limits, shared by every server instance.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('chat', 'report', 'drill')),
  used integer not null default 0,
  primary key (user_id, day, kind)
);
alter table private.ai_usage enable row level security;
revoke all on private.ai_usage from public, anon, authenticated;

-- Limits live here, not in the arguments, because signed-in users can call this directly.
-- The worst a caller can do is use up their own allowance.
-- Keep in step with DAILY_AI_LIMITS in src/lib/ai/limits.ts.
create or replace function public.consume_ai_quota(p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_limit integer := case p_kind when 'chat' then 200 when 'report' then 20 when 'drill' then 50 end;
begin
  if v_user is null or v_limit is null then
    return false;
  end if;

  insert into private.ai_usage as u (user_id, day, kind, used)
  values (v_user, (now() at time zone 'utc')::date, p_kind, 1)
  on conflict (user_id, day, kind) do update set used = u.used + 1 where u.used < v_limit;

  return found;
end;
$$;

revoke execute on function public.consume_ai_quota(text) from public, anon;
grant execute on function public.consume_ai_quota(text) to authenticated;
