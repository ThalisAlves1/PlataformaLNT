-- Rollback operacional: suspenda novas devoluções pontuais e conclua as
-- correções pendentes antes de reverter a interface. Preserve o histórico.
begin;

set local lock_timeout = '5s';

alter table public.plans
  add column returned_training_id bigint,
  add constraint plans_returned_training_status_check
    check (returned_training_id is null or status = 'Devolvido') not valid;

alter table public.review_messages
  add column returned_training_id bigint,
  add column returned_training_topic text;

-- Os marcadores são preenchidos pelas RPCs. Nenhuma relação adicional entre
-- planos e treinamentos é criada, preservando os embeds existentes do PostgREST.
drop policy if exists "plans_insert_own" on public.plans;
create policy "plans_insert_own" on public.plans for insert
with check ((select auth.uid()) = user_id and returned_training_id is null);

drop policy if exists "plans_update_own" on public.plans;
create policy "plans_update_own" on public.plans for update
using ((select auth.uid()) = user_id and returned_training_id is null)
with check (
  (select auth.uid()) = user_id
  and returned_training_id is null
  and status in ('Em elaboração', 'Aguardando revisão')
);

drop policy if exists "trainings_insert_own" on public.trainings;
create policy "trainings_insert_own" on public.trainings for insert
with check (
  exists (
    select 1 from public.plans
    where plans.id = trainings.plan_id
      and plans.user_id = (select auth.uid())
      and plans.returned_training_id is null
  )
);

drop policy if exists "trainings_update_own_or_admin" on public.trainings;
create policy "trainings_update_own_or_admin" on public.trainings for update
using (
  exists (
    select 1 from public.plans
    where plans.id = trainings.plan_id
      and (public.is_admin() or
        (plans.user_id = (select auth.uid()) and plans.returned_training_id is null))
  )
);

drop policy if exists "review_messages_insert_participants" on public.review_messages;
create policy "review_messages_insert_participants" on public.review_messages for insert
with check (
  author_id = (select auth.uid()) and (
    public.is_admin() or (
      returned_training_id is null and returned_training_topic is null
      and exists (
        select 1 from public.plans
        where plans.id = review_messages.plan_id
          and plans.user_id = (select auth.uid())
          and plans.status = 'Devolvido'
      )
    )
  )
);

create or replace function public.return_training_for_revision(
  target_plan_id bigint,
  target_training_id bigint,
  return_message text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  training_topic text;
  reason text := btrim(return_message);
  current_user_id uuid := (select auth.uid());
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem devolver um treinamento.';
  end if;
  if reason is null or char_length(reason) not between 10 and 2000 then
    raise exception 'Informe uma justificativa de 10 a 2000 caracteres.';
  end if;

  update public.plans
  set status = 'Devolvido',
      returned_training_id = target_training_id,
      reviewed_by = current_user_id,
      reviewed_at = now()
  where id = target_plan_id and status = 'Aguardando revisão';

  if not found then
    raise exception 'A LNT não está aguardando revisão. Atualize a fila.';
  end if;

  select topic into training_topic
  from public.trainings
  where id = target_training_id and plan_id = target_plan_id
  for update;

  if not found then
    raise exception 'O treinamento selecionado não pertence a esta LNT.';
  end if;

  insert into public.review_messages
    (plan_id, author_id, message, returned_training_id, returned_training_topic)
  values (target_plan_id, current_user_id, reason, target_training_id, training_topic);
end;
$$;

create or replace function public.resubmit_corrected_training(
  target_plan_id bigint,
  target_training_id bigint,
  expected_reviewed_at timestamptz,
  training_values jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  corrected public.trainings%rowtype;
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Usuário não autenticado.';
  end if;

  perform 1
  from public.plans
  where id = target_plan_id
    and user_id = current_user_id
    and status = 'Devolvido'
    and returned_training_id = target_training_id
    and reviewed_at = expected_reviewed_at
  for update;

  if not found then
    raise exception 'Esta devolutiva foi atualizada ou já foi respondida. Atualize a página.';
  end if;

  corrected := jsonb_populate_record(null::public.trainings, training_values);
  if exists (
    select 1 from unnest(array[
      corrected.topic, corrected.need, corrected.need_source, corrected.process_name,
      corrected.risk_description, corrected.risk_level, corrected.priority, corrected.objective,
      corrected.competency_type, corrected.indicator_name, corrected.target_value,
      corrected.audience, corrected.quarter, corrected.frequency, corrected.modality
    ]) as field(value)
    where nullif(btrim(value), '') is null
  ) or corrected.mandatory is null
    or corrected.coverage_target is null or corrected.coverage_target not between 1 and 100
    or corrected.duration_hours is null or corrected.duration_hours < 0.5
    or corrected.target_count < 1 then
    raise exception 'Confira os campos obrigatórios, a cobertura, a quantidade e a carga horária.';
  end if;

  update public.trainings
  set topic = corrected.topic,
      need = corrected.need,
      need_source = corrected.need_source,
      process_name = corrected.process_name,
      risk_description = corrected.risk_description,
      risk_level = corrected.risk_level,
      priority = corrected.priority,
      objective = corrected.objective,
      competency_type = corrected.competency_type,
      indicator_name = corrected.indicator_name,
      baseline_value = corrected.baseline_value,
      target_value = corrected.target_value,
      audience = corrected.audience,
      target_count = corrected.target_count,
      coverage_target = corrected.coverage_target,
      mandatory = corrected.mandatory,
      scheduled_date = corrected.scheduled_date,
      quarter = corrected.quarter,
      duration_hours = corrected.duration_hours,
      frequency = corrected.frequency,
      modality = corrected.modality
  where id = target_training_id and plan_id = target_plan_id;

  if not found then
    raise exception 'O treinamento selecionado não pertence a esta LNT.';
  end if;

  update public.plans
  set status = 'Aguardando revisão',
      returned_training_id = null,
      reviewed_by = null,
      reviewed_at = null,
      submitted_at = now()
  where id = target_plan_id;
end;
$$;

-- O envio de novos rascunhos só substitui devoluções da LNT inteira.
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

  select count(*)::integer into draft_training_count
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
      and returned.returned_training_id is null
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

revoke all on function public.return_training_for_revision(bigint, bigint, text) from public;
revoke all on function public.resubmit_corrected_training(bigint, bigint, timestamptz, jsonb) from public;
revoke all on function public.submit_own_draft_plans() from public;
grant execute on function public.return_training_for_revision(bigint, bigint, text) to authenticated;
grant execute on function public.resubmit_corrected_training(bigint, bigint, timestamptz, jsonb) to authenticated;
grant execute on function public.submit_own_draft_plans() to authenticated;

notify pgrst, 'reload schema';

commit;
