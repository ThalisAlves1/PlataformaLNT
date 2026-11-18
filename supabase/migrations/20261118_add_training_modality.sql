alter table public.trainings
  add column if not exists modality text not null default 'Presencial';

alter table public.trainings
  drop constraint if exists trainings_modality_check;

alter table public.trainings
  add constraint trainings_modality_check
  check (modality in (
    'Presencial',
    'EAD (Academia HUSF)',
    'Híbrido (EAD e presencial)',
    'In loco (no setor)'
  ));
