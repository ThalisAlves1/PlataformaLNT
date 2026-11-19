create or replace function public.submit_own_draft_plans()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  draft_training_count integer;
  submitted_count integer;
begin
  if current_user_id is null then
    raise exception 'Usuário não autenticado.';
  end if;

  select count(*)::integer
  into draft_training_count
  from public.trainings training
  join public.plans plan on plan.id = training.plan_id
  where plan.user_id = current_user_id
    and plan.status = 'Em elaboração';

  if draft_training_count < 12 then
    raise exception 'Cadastre no mínimo 12 treinamentos antes de enviar para aprovação. Atualmente existem %.', draft_training_count;
  end if;

  with submitted as (
    update public.plans
    set status = 'Aguardando revisão',
        protocol = coalesce(protocol, 'PAT-2027-' || id::text || '-' || upper(substr(md5(random()::text), 1, 6))),
        submitted_at = now()
    where user_id = current_user_id
      and status = 'Em elaboração'
    returning area, section
  ), replaced as (
    update public.plans returned
    set status = 'Substituído'
    where returned.user_id = current_user_id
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

revoke all on function public.submit_own_draft_plans() from public;
grant execute on function public.submit_own_draft_plans() to authenticated;

notify pgrst, 'reload schema';
