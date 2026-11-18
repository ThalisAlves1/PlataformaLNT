alter table public.plans
add column if not exists section text;

update public.plans
set section = 'Não informada'
where section is null or btrim(section) = '';

alter table public.plans
alter column section set not null;
