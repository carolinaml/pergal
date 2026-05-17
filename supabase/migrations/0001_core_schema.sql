-- Core schema for AI Virtual Album
create extension if not exists pgcrypto;
create extension if not exists unaccent;
create extension if not exists pg_trgm;

create table if not exists profiles (
  id uuid primary key,
  email text unique not null,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists storage_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  provider text not null check (provider in ('google_drive','icloud')),
  provider_account_id text not null,
  token_ref text not null,
  refresh_token_ref text,
  scope text,
  expires_at timestamptz,
  status text not null default 'active' check (status in ('active','revoked','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists albums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  title varchar(120) not null,
  description varchar(300),
  visibility text not null default 'private' check (visibility in ('private','invited_only')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references albums(id) on delete cascade,
  owner_id uuid not null references profiles(id) on delete cascade,
  storage_account_id uuid not null references storage_accounts(id) on delete cascade,
  provider_file_id text not null,
  provider_link text not null,
  mime_type text,
  width int,
  height int,
  exif_taken_at timestamptz,
  exif_lat numeric,
  exif_lng numeric,
  status text not null default 'active' check (status in ('active','unavailable','deleted')),
  last_checked_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists photo_descriptions (
  photo_id uuid primary key references photos(id) on delete cascade,
  owner_text varchar(100),
  ai_suggested_text varchar(100),
  ai_confidence numeric(4,3) check (ai_confidence is null or (ai_confidence >= 0 and ai_confidence <= 1)),
  accepted_source text check (accepted_source in ('owner','ai','mixed')),
  updated_at timestamptz not null default now()
);

create table if not exists album_invites (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references albums(id) on delete cascade,
  inviter_id uuid not null references profiles(id) on delete cascade,
  invitee_email text not null,
  invitee_user_id uuid references profiles(id) on delete set null,
  role text not null default 'viewer' check (role in ('viewer','commenter')),
  status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  album_id uuid references albums(id) on delete cascade,
  photo_id uuid references photos(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  body varchar(100) not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint comments_target_chk check (
    (album_id is not null and photo_id is null)
    or (album_id is null and photo_id is not null)
  ),
  constraint comments_body_not_blank_chk check (char_length(trim(body)) > 0)
);

create table if not exists organizer_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  event_key text not null,
  title_suggestion text,
  start_at timestamptz,
  end_at timestamptz,
  centroid_lat numeric,
  centroid_lng numeric,
  confidence numeric(4,3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  created_at timestamptz not null default now()
);

create table if not exists organizer_event_photos (
  event_id uuid not null references organizer_events(id) on delete cascade,
  photo_id uuid not null references photos(id) on delete cascade,
  primary key (event_id, photo_id)
);

create table if not exists link_health_checks (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references photos(id) on delete cascade,
  checked_at timestamptz not null default now(),
  http_status int,
  result text not null check (result in ('ok','expired','missing','forbidden','error')),
  action_taken text not null check (action_taken in ('none','refreshed','marked_unavailable'))
);

alter table albums add column if not exists cover_photo_id uuid references photos(id) on delete set null;
