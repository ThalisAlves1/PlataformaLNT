-- Preserve devolutivas antigas e conclua os lotes abertos antes de reverter a interface.
begin;

set local lock_timeout = '5s';

alter table public.plans
  add column returned_training_ids bigint[],
  add constraint plans_returned_training_ids_check
    check (
      returned_training_ids is null or (
        cardinality(returned_training_ids) > 0
        and returned_training_id is not null
        and returned_training_ids[1] is not distinct from returned_training_id
      )
    ) not valid;

create or replace function public.return_reviewed_plan(
  target_plan_id bigint,
  expected_submitted_at timestamptz,
  training_returns jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  requested_ids bigint[];
  matched_count bigint;
  current_user_id uuid := (select auth.uid());
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem devolver uma LNT revisada.';
  end if;
  if jsonb_typeof(training_returns) is distinct from 'array' then
    raise exception 'Marque pelo menos um treinamento para devolução.';
  end if;

  select array_agg(item.training_id order by item.training_id)
  into requested_ids
  from jsonb_to_recordset(training_returns) as item(training_id bigint, reason text);

  if requested_ids is null then
    raise exception 'Marque pelo menos um treinamento para devolução.';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(training_returns) as item(training_id bigint, reason text)
    where item.training_id is null
      or coalesce(char_length(btrim(item.reason)), 0) not between 10 and 2000
  ) then
    raise exception 'Informe uma justificativa de 10 a 2000 caracteres para cada treinamento marcado.';
  end if;

  perform 1 from public.plans
  where id = target_plan_id
    and status = 'Aguardando revisão'
    and submitted_at is not distinct from expected_submitted_at
  for update;

  if not found then
    raise exception 'A LNT foi atualizada ou saiu da fila de revisão. Atualize a lista.';
  end if;

  perform 1 from public.trainings
  where plan_id = target_plan_id and id = any(requested_ids)
  order by id
  for update;
  get diagnostics matched_count = row_count;

  if matched_count <> cardinality(requested_ids) then
    raise exception 'Confira os itens marcados. Há treinamentos duplicados ou fora desta LNT.';
  end if;

  update public.plans
  set status = 'Devolvido',
      returned_training_id = requested_ids[1],
      returned_training_ids = requested_ids,
      reviewed_by = current_user_id,
      reviewed_at = now()
  where id = target_plan_id;

  insert into public.review_messages
    (plan_id, author_id, message, returned_training_id, returned_training_topic)
  select target_plan_id, current_user_id, btrim(item.reason), training.id, training.topic
  from jsonb_to_recordset(training_returns) as item(training_id bigint, reason text)
  join public.trainings training on training.id = item.training_id and training.plan_id = target_plan_id;
end;
$$;

-- Executado só pelo reenvio, após conferir o gestor e todo o lote.
create or replace function public.apply_training_revision_values(
  target_plan_id bigint,
  target_training_id bigint,
  training_values jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  corrected public.trainings%rowtype;
begin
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
end;
$$;

create or replace function public.resubmit_corrected_trainings(
  target_plan_id bigint,
  expected_reviewed_at timestamptz,
  corrected_trainings jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_ids bigint[];
  supplied_ids bigint[];
  correction record;
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Usuário não autenticado.';
  end if;

  select coalesce(returned_training_ids, array[returned_training_id]) into expected_ids
  from public.plans
  where id = target_plan_id
    and user_id = current_user_id
    and status = 'Devolvido'
    and returned_training_id is not null
    and reviewed_at = expected_reviewed_at
  for update;

  if not found then
    raise exception 'Esta devolutiva foi atualizada ou já foi respondida. Atualize a página.';
  end if;
  if jsonb_typeof(corrected_trainings) is distinct from 'array' then
    raise exception 'Reenvie todos os treinamentos indicados na devolutiva.';
  end if;

  select array_agg(item.training_id order by item.training_id) into supplied_ids
  from jsonb_to_recordset(corrected_trainings) as item(training_id bigint, training_values jsonb);

  if supplied_ids is distinct from expected_ids then
    raise exception 'Reenvie todos os treinamentos indicados na devolutiva.';
  end if;

  for correction in
    select * from jsonb_to_recordset(corrected_trainings) as item(training_id bigint, training_values jsonb)
    order by training_id
  loop
    perform public.apply_training_revision_values(
      target_plan_id, correction.training_id, correction.training_values
    );
  end loop;

  update public.plans
  set status = 'Aguardando revisão',
      returned_training_id = null,
      returned_training_ids = null,
      reviewed_by = null,
      reviewed_at = null,
      submitted_at = now()
  where id = target_plan_id;
end;
$$;

-- Compatibilidade com clientes antigos para devoluções de um único item.
create or replace function public.resubmit_corrected_training(
  target_plan_id bigint,
  target_training_id bigint,
  expected_reviewed_at timestamptz,
  training_values jsonb
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select public.resubmit_corrected_trainings(
    target_plan_id,
    expected_reviewed_at,
    jsonb_build_array(jsonb_build_object('training_id', target_training_id, 'training_values', training_values))
  );
$$;

revoke all on function public.apply_training_revision_values(bigint, bigint, jsonb) from public, anon, authenticated;
revoke all on function public.return_reviewed_plan(bigint, timestamptz, jsonb) from public, anon;
revoke all on function public.resubmit_corrected_trainings(bigint, timestamptz, jsonb) from public, anon;
grant execute on function public.return_reviewed_plan(bigint, timestamptz, jsonb) to authenticated;
grant execute on function public.resubmit_corrected_trainings(bigint, timestamptz, jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
