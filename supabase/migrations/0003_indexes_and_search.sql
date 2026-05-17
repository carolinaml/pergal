-- Search and performance indexes
create index if not exists idx_tags_owner_norm on tags(owner_id, normalized_label);
create index if not exists idx_tags_norm_trgm on tags using gin (normalized_label gin_trgm_ops);
create index if not exists idx_photo_tags_tag_id on photo_tags(tag_id);
create index if not exists idx_photo_tags_photo_id on photo_tags(photo_id);
create index if not exists idx_album_invites_album_status on album_invites(album_id, status);
create index if not exists idx_photos_album_owner on photos(album_id, owner_id);

create or replace view v_photo_search as
select
  p.id as photo_id,
  p.album_id,
  p.owner_id,
  t.id as tag_id,
  t.label,
  t.normalized_label,
  pt.source,
  pt.confidence,
  pt.created_at
from photos p
join photo_tags pt on pt.photo_id = p.id
join tags t on t.id = pt.tag_id
where p.deleted_at is null
  and p.status <> 'deleted';
