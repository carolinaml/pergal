-- Tags and photo_tags schema
create or replace function normalize_tag(input text)
returns text
language sql
immutable
as $$
  select lower(trim(regexp_replace(unaccent(coalesce(input, '')), '\\s+', ' ', 'g')));
$$;

create table if not exists tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  label text not null,
  normalized_label text generated always as (normalize_tag(label)) stored,
  source text not null default 'ai' check (source in ('owner','ai','system')),
  confidence numeric(4,3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tags_label_len_chk check (char_length(label) between 1 and 40),
  constraint tags_label_not_blank_chk check (char_length(trim(label)) > 0),
  constraint tags_owner_norm_unique unique (owner_id, normalized_label)
);

create table if not exists photo_tags (
  photo_id uuid not null references photos(id) on delete cascade,
  tag_id uuid not null references tags(id) on delete cascade,
  tagged_by uuid references profiles(id) on delete set null,
  source text not null default 'ai' check (source in ('owner','ai','system')),
  confidence numeric(4,3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  created_at timestamptz not null default now(),
  primary key (photo_id, tag_id)
);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_tags_updated_at on tags;
create trigger trg_tags_updated_at
before update on tags
for each row
execute function set_updated_at();

create or replace function prevent_cross_owner_photo_tag()
returns trigger
language plpgsql
as $$
declare
  v_photo_owner uuid;
  v_tag_owner uuid;
begin
  select owner_id into v_photo_owner from photos where id = new.photo_id;
  select owner_id into v_tag_owner from tags where id = new.tag_id;

  if v_photo_owner is null or v_tag_owner is null then
    raise exception 'photo or tag not found';
  end if;

  if v_photo_owner <> v_tag_owner then
    raise exception 'cross-owner tag assignment is not allowed';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_cross_owner_photo_tag on photo_tags;
create trigger trg_prevent_cross_owner_photo_tag
before insert or update on photo_tags
for each row
execute function prevent_cross_owner_photo_tag();
