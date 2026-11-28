-- Pièces jointes d'un CV : photos, PDF, présentations. Les fichiers vivent dans un espace de stockage privé ;
-- seules les fonctions kindayz-* y accèdent. Une photo n'est servie nette qu'après validation par la personne.
create table if not exists public.kindayz_pieces (
  id uuid primary key default gen_random_uuid(),
  cv_id uuid not null references public.kindayz_cv(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('image','pdf','ppt')),
  name text not null check (char_length(name) between 1 and 120),
  mime text not null,
  size integer not null check (size > 0),
  path text not null unique,
  blur_path text,
  created_at timestamptz not null default now()
);
create index if not exists kindayz_pieces_cv_idx on public.kindayz_pieces(cv_id, created_at);
alter table public.kindayz_pieces enable row level security;
revoke all on public.kindayz_pieces from anon, authenticated;
comment on table public.kindayz_pieces is 'Pièces jointes des CV Kindayz. Accès uniquement via les fonctions kindayz-* (RLS sans politique).';

insert into storage.buckets (id, name, public, file_size_limit)
values ('kindayz-pieces', 'kindayz-pieces', false, 10485760)
on conflict (id) do nothing;
