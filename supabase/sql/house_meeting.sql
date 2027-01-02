-- The weekly cabinet meeting. Replace OWNER_UID with the user id from Authentication > Users.
create table if not exists public.house_meeting (
  id text primary key, due timestamptz not null, body jsonb not null, made_at timestamptz not null default now(),
  result jsonb, began_at timestamptz, done_at timestamptz, tries int not null default 0, err text);
alter table public.house_meeting enable row level security;
create policy "Owner only" on public.house_meeting for all to authenticated using ((select auth.uid()) = 'OWNER_UID'::uuid) with check ((select auth.uid()) = 'OWNER_UID'::uuid);
revoke all on public.house_meeting from anon, authenticated;
grant select, insert, update, delete on public.house_meeting to authenticated;
-- Cron: every 10 minutes, and only when a meeting is due, call house-meeting with {"mode":"cron"}
-- and the x-cron-key header (see cron_key.sql). Give net.http_post a timeout of 150000 ms.
