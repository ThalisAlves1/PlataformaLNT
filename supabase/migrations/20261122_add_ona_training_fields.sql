alter table public.trainings
  add column if not exists need_source text,
  add column if not exists process_name text,
  add column if not exists risk_description text,
  add column if not exists risk_level text,
  add column if not exists objective text,
  add column if not exists competency_type text,
  add column if not exists indicator_name text,
  add column if not exists baseline_value text,
  add column if not exists target_value text,
  add column if not exists target_count integer,
  add column if not exists coverage_target numeric(5,2),
  add column if not exists mandatory boolean not null default false,
  add column if not exists scheduled_date date,
  add column if not exists duration_hours numeric(6,2),
  add column if not exists responsible text,
  add column if not exists evidence_method text,
  add column if not exists assessment_method text,
  add column if not exists effectiveness_method text,
  add column if not exists effectiveness_days integer;

alter table public.trainings
  drop constraint if exists trainings_risk_level_check,
  add constraint trainings_risk_level_check check (risk_level is null or risk_level in ('Baixo', 'Moderado', 'Alto', 'Crítico')),
  drop constraint if exists trainings_coverage_target_check,
  add constraint trainings_coverage_target_check check (coverage_target is null or coverage_target between 1 and 100),
  drop constraint if exists trainings_effectiveness_days_check,
  add constraint trainings_effectiveness_days_check check (effectiveness_days is null or effectiveness_days between 1 and 365),
  drop constraint if exists trainings_duration_hours_check,
  add constraint trainings_duration_hours_check check (duration_hours is null or duration_hours > 0);

notify pgrst, 'reload schema';
