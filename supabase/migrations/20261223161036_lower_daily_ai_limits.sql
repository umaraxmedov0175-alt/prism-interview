-- Groq's free allowance is shared by the whole site, so one person must not be able to use it up.
-- Same function as before with lower limits. Keep in step with DAILY_AI_LIMITS in src/lib/ai/limits.ts.
create or replace function public.consume_ai_quota(p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_limit integer := case p_kind when 'chat' then 40 when 'report' then 5 when 'drill' then 10 end;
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
