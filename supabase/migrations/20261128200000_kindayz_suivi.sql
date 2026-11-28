-- Initiale, ville et prénom ; pause par la personne présentée ; choix du destinataire ; suivi des échanges.
alter table public.kindayz_cv
  add column if not exists initial text check (initial is null or char_length(initial) between 1 and 2),
  add column if not exists city text check (city is null or char_length(city) between 1 and 60),
  add column if not exists first_name text check (first_name is null or char_length(first_name) between 1 and 30),
  add column if not exists paused_at timestamptz;

-- « paused » : mis en pause par la personne présentée. Le CV n'est plus public, ses fichiers ne sont plus servis.
alter table public.kindayz_cv drop constraint if exists kindayz_cv_status_check;
alter table public.kindayz_cv add constraint kindayz_cv_status_check
  check (status in ('pending_payment','paid','payment_failed','expired','paused'));

-- Un visiteur peut écrire au proche puis à la personne : un échange par (CV, visiteur, destinataire).
alter table public.kindayz_conversations drop constraint if exists kindayz_conversations_cv_id_visitor_id_key;
alter table public.kindayz_conversations add constraint kindayz_conversations_cv_visitor_dest_key unique (cv_id, visitor_id, to_subject);
alter table public.kindayz_conversations
  add column if not exists outcome text check (outcome is null or outcome in ('elsewhere','no_match','met')),
  add column if not exists outcome_at timestamptz,
  add column if not exists outcome_by uuid,
  add column if not exists visitor_city text check (visitor_city is null or char_length(visitor_city) between 1 and 60),
  add column if not exists followup_sent_at timestamptz;

-- Statistiques anonymes : pourquoi un CV est mis en pause ou retiré, comment finit un échange. Aucun identifiant.
create table if not exists public.kindayz_outcomes (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('pause','delete','conversation')),
  reason text not null check (char_length(reason) <= 40),
  intention text,
  created_at timestamptz not null default now()
);
alter table public.kindayz_outcomes enable row level security;
revoke all on public.kindayz_outcomes from anon, authenticated;
comment on table public.kindayz_outcomes is 'Suivi anonyme Kindayz (pauses, retraits, issues des échanges). Accès service uniquement.';

-- Relance « Vous êtes-vous rencontrés ? » : une fois par jour, là où pg_cron existe (pas dans la pile de test locale).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'kindayz-followup';
    perform cron.schedule('kindayz-followup', '0 9 * * *',
      $job$select net.http_post(url := s.url, body := jsonb_build_object('hook', s.secret, 'task', 'followup'), headers := '{"Content-Type":"application/json"}'::jsonb)
           from public.kindayz_settings s where s.name = 'followup_hook'$job$);
  end if;
end $$;
