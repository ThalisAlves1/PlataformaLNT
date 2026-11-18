alter table public.plans drop constraint if exists plans_status_check;

alter table public.plans
  add constraint plans_status_check
  check (status in ('Em elaboração', 'Aguardando revisão', 'Devolvido', 'Aprovado'));

create table if not exists public.review_messages (
  id bigint generated always as identity primary key,
  plan_id bigint not null references public.plans(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists review_messages_plan_created_idx
  on public.review_messages (plan_id, created_at);

alter table public.review_messages enable row level security;

create policy "review_messages_read_participants"
on public.review_messages for select
using (
  public.is_admin() or exists (
    select 1 from public.plans
    where plans.id = review_messages.plan_id
      and plans.user_id = (select auth.uid())
  )
);

create policy "review_messages_insert_participants"
on public.review_messages for insert
with check (
  author_id = (select auth.uid()) and (
    public.is_admin() or exists (
      select 1 from public.plans
      where plans.id = review_messages.plan_id
        and plans.user_id = (select auth.uid())
        and plans.status = 'Devolvido'
    )
  )
);

grant select, insert on public.review_messages to authenticated;
grant usage, select on sequence public.review_messages_id_seq to authenticated;

create or replace function public.return_plan_for_revision(target_plan_id bigint, return_message text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem devolver uma LNT.';
  end if;

  if char_length(btrim(return_message)) < 10 then
    raise exception 'A justificativa deve ter pelo menos 10 caracteres.';
  end if;

  update public.plans
  set status = 'Devolvido', reviewed_by = current_user_id, reviewed_at = now()
  where id = target_plan_id and status = 'Aguardando revisão';

  if not found then
    raise exception 'A LNT não está aguardando revisão.';
  end if;

  insert into public.review_messages (plan_id, author_id, message)
  values (target_plan_id, current_user_id, btrim(return_message));
end;
$$;

grant execute on function public.return_plan_for_revision(bigint, text) to authenticated;

notify pgrst, 'reload schema';
