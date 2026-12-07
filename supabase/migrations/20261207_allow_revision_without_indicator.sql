-- A melhoria ou meta esperada é obrigatória. O indicador legado é opcional.
begin;

set local lock_timeout = '5s';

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
      corrected.competency_type, corrected.target_value,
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

commit;
