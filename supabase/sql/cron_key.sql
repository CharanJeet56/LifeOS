-- A secret key that only the scheduled jobs know, so nobody else can trigger the report emails.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_key')
where not exists (select 1 from vault.secrets where name = 'cron_key');

create or replace function public.check_cron_key(k text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'cron_key' and decrypted_secret = k);
$$;
revoke all on function public.check_cron_key(text) from public, anon, authenticated;
grant execute on function public.check_cron_key(text) to service_role;

-- In each cron job that calls send-report, add this header next to Authorization:
--   'x-cron-key', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_key')
