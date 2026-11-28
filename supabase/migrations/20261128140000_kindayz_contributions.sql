-- Portraits à plusieurs voix : jusqu'à deux proches peuvent compléter le CV de l'auteur (trois voix au total).
alter table public.kindayz_cv add column if not exists invite_token text unique;
create table if not exists public.kindayz_contributions (
  id uuid primary key default gen_random_uuid(),
  cv_id uuid not null references public.kindayz_cv(id) on delete cascade,
  contributor_id uuid not null references auth.users(id) on delete cascade,
  relation text not null check (char_length(relation) between 1 and 60),
  body text not null check (char_length(body) between 10 and 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (cv_id, contributor_id)
);
create index if not exists kindayz_contributions_cv_idx on public.kindayz_contributions(cv_id, status);
alter table public.kindayz_contributions enable row level security;
revoke all on public.kindayz_contributions from anon, authenticated;
comment on table public.kindayz_contributions is 'Ajouts des proches invités sur un CV Kindayz. Accès uniquement via les fonctions kindayz-* (RLS sans politique).';
