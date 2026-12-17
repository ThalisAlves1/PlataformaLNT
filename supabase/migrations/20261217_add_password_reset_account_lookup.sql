create or replace function public.find_password_reset_account(account_email text)
returns table (id uuid, full_name text, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select profile.id, profile.full_name, account.email::text
  from public.profiles as profile
  join auth.users as account on account.id = profile.id
  where profile.role = 'usuario'
    and account.deleted_at is null
    and lower(account.email) = lower(account_email)
  limit 2;
$$;

revoke all on function public.find_password_reset_account(text) from public, anon, authenticated;
grant execute on function public.find_password_reset_account(text) to service_role;
