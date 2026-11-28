-- Validation revue : prénom de l'auteur (visible par la personne seulement), choix du mode de contact,
-- demande de correction, et compte de la personne présentée pour recevoir les messages directement.
alter table public.kindayz_cv
  add column if not exists author_name text check (author_name is null or char_length(author_name) between 1 and 40),
  add column if not exists contact_mode text not null default 'via_author' check (contact_mode in ('via_author','direct')),
  add column if not exists subject_user_id uuid references auth.users(id) on delete set null,
  add column if not exists correction_request text check (correction_request is null or char_length(correction_request) <= 600),
  add column if not exists correction_requested_at timestamptz;
alter table public.kindayz_conversations add column if not exists to_subject boolean not null default false;
