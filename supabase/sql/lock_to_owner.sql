-- Only the signed-in owner can read or change LifeOS data.
-- Replace OWNER_UID with the user id from Authentication > Users.
begin;
alter table public.lifeos_data enable row level security;
drop policy if exists "Allow all for anon" on public.lifeos_data;
drop policy if exists "Owner only" on public.lifeos_data;
create policy "Owner only" on public.lifeos_data for all to authenticated
  using ((select auth.uid()) = 'OWNER_UID'::uuid)
  with check ((select auth.uid()) = 'OWNER_UID'::uuid);
revoke all on public.lifeos_data from anon;
grant select, insert, update on public.lifeos_data to authenticated;
commit;
