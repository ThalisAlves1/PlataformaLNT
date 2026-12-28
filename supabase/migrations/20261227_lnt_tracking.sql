begin;
create table public.lnt_tracking (
 training_id bigint primary key references public.trainings(id) on delete cascade,
 planned numeric(13,2) check(planned>=0),
 paid numeric(13,2) check(paid>=0),
 status text not null default 'Pendente' check(status in ('Pendente','Realizado','Cancelado')),
 scheduled date,
 completed date,
 participants integer check(participants>=0),
 measured date,
 result text,
 achieved boolean,
 note text,
 revision integer not null default 1,
 check ((status='Realizado')=(completed is not null)),
 check (status='Realizado' or (participants is null and measured is null)),
 check (measured is null or measured>=completed),
 check ((measured is null and result is null and achieved is null) or
 (measured is not null and nullif(trim(result),'') is not null and achieved is not null))
);
alter table public.lnt_tracking enable row level security;
create policy tracking_admin on public.lnt_tracking for all to authenticated using(public.is_admin()) with check(public.is_admin());
revoke all on public.lnt_tracking from public, anon, authenticated;
grant select,insert,update on public.lnt_tracking to authenticated;
create table public.lnt_budget (
 cycle integer primary key,
 amount numeric(13,2) not null check(amount>=0)
);
alter table public.lnt_budget enable row level security;
create policy budget_admin on public.lnt_budget for all to authenticated using(public.is_admin()) with check(public.is_admin());
revoke all on public.lnt_budget from public, anon, authenticated;
grant select,insert,update on public.lnt_budget to authenticated;
commit;
