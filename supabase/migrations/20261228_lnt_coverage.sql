alter table public.lnt_tracking
 add column eligible integer,
 add column graduates integer,
 add constraint lnt_coverage_valid check (
   (eligible is null and graduates is null) or
   (status='Realizado' and eligible is not null and graduates is not null
    and eligible >= 0 and graduates between 0 and eligible
    and (participants is null or graduates <= participants))
 );
