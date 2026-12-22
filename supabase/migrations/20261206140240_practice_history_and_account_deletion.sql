-- 0008_practice_history_and_account_deletion.sql
-- 1. Practice history, stored as the same documents the browser keeps.
create table if not exists public.practice_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('session', 'report', 'story', 'plan', 'saved_questions')),
  id text not null check (char_length(id) between 1 and 100),
  data jsonb not null check (octet_length(data::text) <= 1000000),
  updated_at timestamptz not null default now(),
  -- The primary key starts with user_id, so it also serves the policy below.
  primary key (user_id, kind, id)
);

alter table public.practice_items enable row level security;

create policy "Users manage own practice items" on public.practice_items
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.practice_items from anon, authenticated;
grant select, insert, update, delete on public.practice_items to authenticated;

-- Keeps one account from filling the database.
create or replace function private.limit_practice_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.practice_items where user_id = new.user_id) >= 1000
    and not exists (
      select 1 from public.practice_items
      where user_id = new.user_id and kind = new.kind and id = new.id
    )
  then
    raise exception 'practice item limit reached';
  end if;
  return new;
end;
$$;
revoke execute on function private.limit_practice_items() from public, anon, authenticated;

create trigger practice_items_limit before insert on public.practice_items
  for each row execute function private.limit_practice_items();

-- 2. Account deletion. It can only ever delete the caller.
-- Every user table references auth.users with "on delete cascade".
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
