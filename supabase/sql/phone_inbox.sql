-- Bank messages from the owner's iPhone. Replace OWNER_UID with the user id from Authentication > Users.
create table if not exists public.phone_keys (hash text primary key, made_at timestamptz not null default now(), used_at timestamptz);
create table if not exists public.phone_inbox (
  id text primary key, at timestamptz not null default now(), kind text not null check (kind in ('out','in','raw')),
  amount numeric, who text not null default '', day date, ref text, raw text, done boolean not null default false);
create index if not exists phone_inbox_waiting on public.phone_inbox (at) where not done;
alter table public.phone_keys enable row level security;
alter table public.phone_inbox enable row level security;
create policy "Owner only" on public.phone_keys for all to authenticated using ((select auth.uid()) = 'OWNER_UID'::uuid) with check ((select auth.uid()) = 'OWNER_UID'::uuid);
create policy "Owner only" on public.phone_inbox for all to authenticated using ((select auth.uid()) = 'OWNER_UID'::uuid) with check ((select auth.uid()) = 'OWNER_UID'::uuid);
revoke all on public.phone_keys, public.phone_inbox from anon, authenticated;
grant select, insert, delete on public.phone_keys to authenticated;
grant select, update, delete on public.phone_inbox to authenticated;
