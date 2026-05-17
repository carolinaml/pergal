-- Align photos schema with frontend query fields used by useGalleryData.
alter table if exists photos
  add column if not exists title text not null default '';

alter table if exists photos
  add column if not exists description text;

notify pgrst, 'reload schema';