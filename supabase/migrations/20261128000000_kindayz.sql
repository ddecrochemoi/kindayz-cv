-- Schéma Kindayz (copie de la production, pour l'environnement de test local).
create table public.kindayz_cv (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  intention text not null check (intention in ('Rencontre amoureuse','Rencontre amicale')),
  relation text not null check (char_length(relation) <= 60),
  genre text not null check (genre in ('Une femme','Un homme')),
  caractere text not null check (char_length(caractere) <= 500),
  passions text not null check (char_length(passions) <= 500),
  souvenir text check (char_length(souvenir) <= 500),
  defaut text check (char_length(defaut) <= 120),
  gabarit text not null check (char_length(gabarit) <= 60),
  subject_email text check (char_length(subject_email) <= 254),
  informed boolean not null default false,
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','payment_failed','expired')),
  stripe_session_id text unique,
  stripe_payment_intent text,
  amount_total integer,
  currency text,
  livemode boolean,
  paid_at timestamptz,
  no_identifying_details boolean not null default false,
  validation_status text not null default 'not_requested' check (validation_status in ('not_requested','pending','validated','declined')),
  validation_token text unique,
  validation_email_sent_at timestamptz,
  validation_decided_at timestamptz,
  owner_id uuid references auth.users(id) on delete set null,
  updated_at timestamptz,
  is_hidden boolean not null default false,
  promo_code text
);
create index kindayz_cv_owner_idx on public.kindayz_cv(owner_id);

create table public.kindayz_conversations (
  id uuid primary key default gen_random_uuid(),
  cv_id uuid not null references public.kindayz_cv(id) on delete cascade,
  visitor_id uuid not null references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  visitor_name text not null check (char_length(visitor_name) between 1 and 40),
  owner_name text check (owner_name is null or char_length(owner_name) between 1 and 40),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  last_sender_id uuid,
  visitor_read_at timestamptz,
  owner_read_at timestamptz,
  visitor_notified_at timestamptz,
  owner_notified_at timestamptz,
  closed_at timestamptz,
  closed_by uuid,
  unique (cv_id, visitor_id)
);
create table public.kindayz_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.kindayz_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','contact')),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index kindayz_messages_conv_idx on public.kindayz_messages(conversation_id, id);

alter table public.kindayz_cv enable row level security;
alter table public.kindayz_conversations enable row level security;
alter table public.kindayz_messages enable row level security;
revoke all on public.kindayz_cv, public.kindayz_conversations, public.kindayz_messages from anon, authenticated;
