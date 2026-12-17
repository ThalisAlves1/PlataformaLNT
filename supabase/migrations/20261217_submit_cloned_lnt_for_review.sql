begin;

-- Clone and submit atomically. Existing clones are left unchanged.
create or replace function public.clone_lnt_plan(source_plan_id bigint, destination jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  source public.plans%rowtype;
  owner_id uuid;
  new_plan_id bigint;
  copied_count integer;
begin
  if actor is null then
    raise exception 'Usuário não autenticado.';
  end if;
  select * into source from public.plans
  where id = source_plan_id and (user_id = actor or public.is_admin())
  for share;
  if not found then
    raise exception 'LNT não encontrada ou acesso não permitido.';
  end if;

  owner_id := coalesce(nullif(destination->>'user_id', '')::uuid, actor);
  if not public.is_admin() and owner_id <> actor then
    raise exception 'O gestor só pode criar cópias para sua própria conta.';
  end if;
  if not exists (select 1 from public.profiles where id = owner_id) then
    raise exception 'Selecione uma conta responsável válida.';
  end if;
  if exists (
    select 1 from unnest(array['manager', 'manager_role', 'area', 'section']) as field(name)
    where nullif(btrim(destination->>field.name), '') is null
  ) or coalesce((destination->>'headcount')::integer, 0) <= 0 then
    raise exception 'Preencha o gestor, cargo, setor, seção e quantidade de colaboradores do destino.';
  end if;
  if lower(btrim(destination->>'area')) = lower(btrim(source.area))
    and lower(btrim(destination->>'section')) = lower(btrim(source.section)) then
    raise exception 'Escolha outro setor ou outra seção para a cópia.';
  end if;

  insert into public.plans(user_id, manager, manager_role, area, section, headcount, status)
  values (owner_id, btrim(destination->>'manager'), btrim(destination->>'manager_role'),
    btrim(destination->>'area'), btrim(destination->>'section'),
    (destination->>'headcount')::integer, 'Em elaboração')
  returning id into new_plan_id;

  insert into public.trainings (
    plan_id, topic, need, need_source, process_name, risk_description, risk_level,
    objective, competency_type, indicator_name, baseline_value, target_value,
    audience, target_count, coverage_target, mandatory, scheduled_date, duration_hours,
    responsible, quarter, priority, frequency, modality, evidence_method,
    assessment_method, effectiveness_method, effectiveness_days
  )
  select new_plan_id, topic, need, need_source, process_name, risk_description, risk_level,
    objective, competency_type, indicator_name, baseline_value, target_value,
    audience, target_count, coverage_target, mandatory, scheduled_date, duration_hours,
    responsible, quarter, priority, frequency, modality, evidence_method,
    assessment_method, effectiveness_method, effectiveness_days
  from public.trainings where plan_id = source.id order by id;
  get diagnostics copied_count = row_count;
  if copied_count = 0 then
    raise exception 'A LNT de origem não possui treinamentos para copiar.';
  end if;
  if copied_count < 12 then
    raise exception 'A LNT precisa de pelo menos 12 treinamentos para ser clonada e enviada para revisão. A origem possui %.', copied_count;
  end if;

  update public.plans
  set status = 'Aguardando revisão',
      protocol = 'PAT-2027-' || new_plan_id::text || '-' || upper(substr(md5(random()::text), 1, 6)),
      submitted_at = now()
  where id = new_plan_id;

  return new_plan_id;
end;
$$;

revoke all on function public.clone_lnt_plan(bigint, jsonb) from public, anon;
grant execute on function public.clone_lnt_plan(bigint, jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
