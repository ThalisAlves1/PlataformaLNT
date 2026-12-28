begin;
alter table public.lnt_tracking
 add column person_hours numeric(12,2) check(person_hours>=0),
 add column responses integer,
 add column satisfied integer,
 add column assessed integer,
 add column passed integer,
 add constraint education_counts check(
 (status='Realizado' or (person_hours is null and responses is null and assessed is null)) and
 ((responses is null)=(satisfied is null)) and ((assessed is null)=(passed is null)) and
 satisfied between 0 and responses and passed between 0 and assessed and
 (participants is null or (responses<=participants and assessed<=participants)));
create table public.education_months(
 period date not null check(extract(day from period)=1),
 sector text not null,
 staff integer check(staff>=0),
 analysis jsonb not null default '{}' check(jsonb_typeof(analysis)='object'),
 actions jsonb not null default '[]' check(jsonb_typeof(actions)='array'),
 revision integer not null default 1,
 primary key(period,sector));
alter table public.education_months enable row level security;
create policy education_admin on public.education_months for all to authenticated using(public.is_admin()) with check(public.is_admin());
revoke all on public.education_months from public,anon,authenticated;
grant select,insert,update on public.education_months to authenticated;
commit;
