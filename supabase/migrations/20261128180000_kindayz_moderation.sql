-- Modération : chaque CV publié, texte modifié, voix acceptée ou fichier joint déclenche une alerte à l'éditeur.
-- Le déclencheur appelle la fonction kindayz-moderation ; son adresse et son secret vivent dans kindayz_settings,
-- renseignée à la main sur chaque environnement (jamais dans le dépôt).
create extension if not exists pg_net with schema extensions;

alter table public.kindayz_cv add column if not exists moderation_token text unique;

create table if not exists public.kindayz_settings (
  name text primary key,
  url text,
  secret text
);
alter table public.kindayz_settings enable row level security;
revoke all on public.kindayz_settings from anon, authenticated;
comment on table public.kindayz_settings is 'Réglages internes Kindayz (adresse et secret de l''alerte de modération). Accès service uniquement.';

create or replace function public.kindayz_notify_moderation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  cfg record;
  target uuid;
  kind text;
begin
  select s.url, s.secret into cfg from public.kindayz_settings s where s.name = 'moderation_hook';
  if cfg.url is null or cfg.secret is null then return null; end if;

  if tg_table_name = 'kindayz_cv' then
    if new.status <> 'paid' then return null; end if;
    if tg_op = 'UPDATE' and old.status = 'paid' then
      if old.caractere is not distinct from new.caractere and old.passions is not distinct from new.passions
         and old.souvenir is not distinct from new.souvenir and old.defaut is not distinct from new.defaut then
        return null;
      end if;
      kind := 'edit';
    else
      kind := 'cv';
    end if;
    target := new.id;
  elsif tg_table_name = 'kindayz_pieces' then
    target := new.cv_id; kind := 'piece';
  else
    if new.status <> 'approved' or (tg_op = 'UPDATE' and old.status = 'approved') then return null; end if;
    target := new.cv_id; kind := 'voice';
  end if;

  perform net.http_post(
    url := cfg.url,
    body := jsonb_build_object('hook', cfg.secret, 'cv_id', target, 'kind', kind),
    headers := '{"Content-Type":"application/json"}'::jsonb
  );
  return null;
exception when others then
  -- Une alerte qui échoue ne doit jamais empêcher une publication.
  return null;
end $$;
revoke all on function public.kindayz_notify_moderation() from public, anon, authenticated;

drop trigger if exists kindayz_cv_moderation on public.kindayz_cv;
create trigger kindayz_cv_moderation after insert or update on public.kindayz_cv
  for each row execute function public.kindayz_notify_moderation();
drop trigger if exists kindayz_pieces_moderation on public.kindayz_pieces;
create trigger kindayz_pieces_moderation after insert on public.kindayz_pieces
  for each row execute function public.kindayz_notify_moderation();
drop trigger if exists kindayz_contributions_moderation on public.kindayz_contributions;
create trigger kindayz_contributions_moderation after insert or update on public.kindayz_contributions
  for each row execute function public.kindayz_notify_moderation();
