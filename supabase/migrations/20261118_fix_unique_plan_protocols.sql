create or replace function public.submit_own_draft_plans()
returns integer
language sql
security invoker
set search_path = ''
as $$
  with updated as (
    update public.plans
    set status = 'Aguardando revisão',
        protocol = 'PAT-2027-' || id::text || '-' || upper(substr(md5(random()::text), 1, 6)),
        submitted_at = now()
    where user_id = (select auth.uid())
      and status = 'Em elaboração'
    returning 1
  )
  select count(*)::integer from updated;
$$;

grant execute on function public.submit_own_draft_plans() to authenticated;

notify pgrst, 'reload schema';
