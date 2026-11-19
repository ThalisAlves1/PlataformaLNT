create type public.user_role as enum ('usuario', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role public.user_role not null default 'usuario',
  created_at timestamptz not null default now()
);

create table public.plans (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  manager text not null,
  manager_role text not null,
  area text not null,
  section text not null,
  headcount integer not null check (headcount > 0),
  status text not null default 'Em elaboração' check (status in ('Em elaboração', 'Aguardando revisão', 'Devolvido', 'Substituído', 'Aprovado')),
  protocol text unique,
  submitted_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.trainings (
  id bigint generated always as identity primary key,
  plan_id bigint not null references public.plans(id) on delete cascade,
  topic text not null,
  need text not null,
  need_source text,
  process_name text,
  risk_description text,
  risk_level text check (risk_level is null or risk_level in ('Baixo', 'Moderado', 'Alto', 'Crítico')),
  objective text,
  competency_type text,
  indicator_name text,
  baseline_value text,
  target_value text,
  audience text not null,
  target_count integer,
  coverage_target numeric(5,2) check (coverage_target is null or coverage_target between 1 and 100),
  mandatory boolean not null default false,
  scheduled_date date,
  duration_hours numeric(6,2) check (duration_hours is null or duration_hours > 0),
  responsible text,
  quarter text not null,
  priority text not null check (priority in ('Alta', 'Média', 'Programada')),
  frequency text not null,
  modality text not null default 'Presencial' check (modality in ('Presencial', 'EAD (Academia HUSF)', 'Híbrido (EAD e presencial)', 'In loco (no setor)')),
  evidence_method text,
  assessment_method text,
  effectiveness_method text,
  effectiveness_days integer check (effectiveness_days is null or effectiveness_days between 1 and 365),
  created_at timestamptz not null default now()
);

create table public.review_messages (
  id bigint generated always as identity primary key,
  plan_id bigint not null references public.plans(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index plans_user_created_idx on public.plans (user_id, created_at desc);
create index plans_status_created_idx on public.plans (status, created_at desc);
create index trainings_plan_idx on public.trainings (plan_id);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.trainings enable row level security;
alter table public.review_messages enable row level security;

create policy "profiles_read_own_or_admin" on public.profiles for select using ((select auth.uid()) = id or public.is_admin());
create policy "plans_read_own_or_admin" on public.plans for select using ((select auth.uid()) = user_id or public.is_admin());
create policy "plans_insert_own" on public.plans for insert with check ((select auth.uid()) = user_id);
create policy "plans_update_own" on public.plans for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and status in ('Em elaboração', 'Aguardando revisão'));
create policy "plans_update_admin" on public.plans for update using (public.is_admin()) with check (public.is_admin());
create policy "trainings_read_own_or_admin" on public.trainings for select using (exists (select 1 from public.plans where plans.id = trainings.plan_id and (plans.user_id = (select auth.uid()) or public.is_admin())));
create policy "trainings_insert_own" on public.trainings for insert with check (exists (select 1 from public.plans where plans.id = trainings.plan_id and plans.user_id = (select auth.uid())));
create policy "trainings_update_own_or_admin" on public.trainings for update using (exists (select 1 from public.plans where plans.id = trainings.plan_id and (plans.user_id = (select auth.uid()) or public.is_admin())));
create policy "review_messages_read_participants" on public.review_messages for select using (public.is_admin() or exists (select 1 from public.plans where plans.id = review_messages.plan_id and plans.user_id = (select auth.uid())));
create policy "review_messages_insert_participants" on public.review_messages for insert with check (author_id = (select auth.uid()) and (public.is_admin() or exists (select 1 from public.plans where plans.id = review_messages.plan_id and plans.user_id = (select auth.uid()) and plans.status = 'Devolvido')));

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles, public.plans, public.trainings to authenticated;
grant select, insert on public.review_messages to authenticated;
grant usage, select on all sequences in schema public to authenticated;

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

  with updated as (
    update public.plans
    set status = 'Aguardando revisão',
        protocol = 'PAT-2027-' || id::text || '-' || upper(substr(md5(random()::text), 1, 6)),
        submitted_at = now()
    where user_id = current_user_id
      and status = 'Em elaboração'
    returning 1
  )
  select count(*)::integer into submitted_count from updated;

  return submitted_count;
end;
$$;

grant execute on function public.submit_own_draft_plans() to authenticated;

-- Depois de criar um usuário no Authentication, promova o administrador:
-- update public.profiles set role = 'admin' where id = 'UUID-DO-USUARIO';
