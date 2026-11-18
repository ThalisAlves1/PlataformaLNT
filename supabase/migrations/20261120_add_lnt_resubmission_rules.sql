alter table public.plans drop constraint if exists plans_status_check;

alter table public.plans
  add constraint plans_status_check
  check (status in ('Em elaboração', 'Aguardando revisão', 'Devolvido', 'Substituído', 'Aprovado'));

create or replace function public.submit_own_draft_plans()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  submitted_count integer;
begin
  with submitted as (
    update public.plans
    set status = 'Aguardando revisão',
        protocol = coalesce(protocol, 'PAT-2027-' || id::text || '-' || upper(substr(md5(random()::text), 1, 6))),
        submitted_at = now()
    where user_id = (select auth.uid())
      and status = 'Em elaboração'
    returning area, section
  ), replaced as (
    update public.plans returned
    set status = 'Substituído'
    where returned.user_id = (select auth.uid())
      and returned.status = 'Devolvido'
      and exists (
        select 1 from submitted
        where submitted.area = returned.area
          and submitted.section = returned.section
      )
    returning 1
  )
  select count(*)::integer into submitted_count from submitted;

  return submitted_count;
end;
$$;

grant execute on function public.submit_own_draft_plans() to authenticated;

notify pgrst, 'reload schema';
