alter table public.plans drop constraint if exists plans_status_check;

update public.plans
set status = 'Aguardando revisão'
where status = 'Enviado para Educação Continuada';

alter table public.plans
  add constraint plans_status_check
  check (status in ('Em elaboração', 'Aguardando revisão', 'Aprovado'));

alter table public.plans
  add column if not exists reviewed_by uuid references public.profiles(id),
  add column if not exists reviewed_at timestamptz;

drop policy if exists "plans_update_own_or_admin" on public.plans;
drop policy if exists "plans_update_own" on public.plans;
drop policy if exists "plans_update_admin" on public.plans;

create policy "plans_update_own"
on public.plans for update
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id and status in ('Em elaboração', 'Aguardando revisão'));

create policy "plans_update_admin"
on public.plans for update
using (public.is_admin())
with check (public.is_admin());
