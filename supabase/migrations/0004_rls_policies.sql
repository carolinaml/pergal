-- Enable RLS
alter table albums enable row level security;
alter table photos enable row level security;
alter table album_invites enable row level security;
alter table comments enable row level security;
alter table tags enable row level security;
alter table photo_tags enable row level security;

-- Albums
create policy albums_select_policy on albums
for select to authenticated
using (
  owner_id = auth.uid()
  or exists (
    select 1
    from album_invites ai
    where ai.album_id = albums.id
      and ai.status = 'accepted'
      and (
        ai.invitee_user_id = auth.uid()
        or lower(ai.invitee_email) = lower(auth.jwt() ->> 'email')
      )
  )
);

create policy albums_insert_policy on albums
for insert to authenticated
with check (owner_id = auth.uid());

create policy albums_update_policy on albums
for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy albums_delete_policy on albums
for delete to authenticated
using (owner_id = auth.uid());

-- Photos
create policy photos_select_policy on photos
for select to authenticated
using (
  owner_id = auth.uid()
  or exists (
    select 1
    from album_invites ai
    where ai.album_id = photos.album_id
      and ai.status = 'accepted'
      and (
        ai.invitee_user_id = auth.uid()
        or lower(ai.invitee_email) = lower(auth.jwt() ->> 'email')
      )
  )
);

create policy photos_insert_policy on photos
for insert to authenticated
with check (owner_id = auth.uid());

create policy photos_update_policy on photos
for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy photos_delete_policy on photos
for delete to authenticated
using (owner_id = auth.uid());

-- Invites
create policy album_invites_select_policy on album_invites
for select to authenticated
using (
  inviter_id = auth.uid()
  or invitee_user_id = auth.uid()
  or lower(invitee_email) = lower(auth.jwt() ->> 'email')
);

create policy album_invites_insert_policy on album_invites
for insert to authenticated
with check (
  inviter_id = auth.uid()
  and exists (
    select 1
    from albums a
    where a.id = album_invites.album_id
      and a.owner_id = auth.uid()
  )
);

create policy album_invites_update_policy on album_invites
for update to authenticated
using (
  exists (
    select 1
    from albums a
    where a.id = album_invites.album_id
      and a.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from albums a
    where a.id = album_invites.album_id
      and a.owner_id = auth.uid()
  )
);

create policy album_invites_delete_policy on album_invites
for delete to authenticated
using (
  exists (
    select 1
    from albums a
    where a.id = album_invites.album_id
      and a.owner_id = auth.uid()
  )
);

-- Comments
create policy comments_select_policy on comments
for select to authenticated
using (
  exists (
    select 1
    from photos p
    left join album_invites ai on ai.album_id = p.album_id
    where comments.photo_id is not null
      and p.id = comments.photo_id
      and (
        p.owner_id = auth.uid()
        or (
          ai.status = 'accepted'
          and (
            ai.invitee_user_id = auth.uid()
            or lower(ai.invitee_email) = lower(auth.jwt() ->> 'email')
          )
        )
      )
  )
  or exists (
    select 1
    from albums a
    left join album_invites ai on ai.album_id = a.id
    where comments.album_id is not null
      and a.id = comments.album_id
      and (
        a.owner_id = auth.uid()
        or (
          ai.status = 'accepted'
          and (
            ai.invitee_user_id = auth.uid()
            or lower(ai.invitee_email) = lower(auth.jwt() ->> 'email')
          )
        )
      )
  )
);

create policy comments_insert_policy on comments
for insert to authenticated
with check (
  author_id = auth.uid()
  and (
    exists (
      select 1
      from photos p
      left join album_invites ai on ai.album_id = p.album_id
      where comments.photo_id is not null
        and p.id = comments.photo_id
        and (
          p.owner_id = auth.uid()
          or (
            ai.status = 'accepted'
            and (
              ai.invitee_user_id = auth.uid()
              or lower(ai.invitee_email) = lower(auth.jwt() ->> 'email')
            )
          )
        )
    )
    or exists (
      select 1
      from albums a
      left join album_invites ai on ai.album_id = a.id
      where comments.album_id is not null
        and a.id = comments.album_id
        and (
          a.owner_id = auth.uid()
          or (
            ai.status = 'accepted'
            and (
              ai.invitee_user_id = auth.uid()
              or lower(ai.invitee_email) = lower(auth.jwt() ->> 'email')
            )
          )
        )
    )
  )
);

create policy comments_delete_policy on comments
for delete to authenticated
using (
  author_id = auth.uid()
  or exists (
    select 1
    from photos p
    where comments.photo_id is not null
      and p.id = comments.photo_id
      and p.owner_id = auth.uid()
  )
  or exists (
    select 1
    from albums a
    where comments.album_id is not null
      and a.id = comments.album_id
      and a.owner_id = auth.uid()
  )
);

-- Tags
create policy tags_select_policy on tags
for select to authenticated
using (
  owner_id = auth.uid()
  or exists (
    select 1
    from photo_tags pt
    join photos p on p.id = pt.photo_id
    join album_invites ai on ai.album_id = p.album_id
    where pt.tag_id = tags.id
      and ai.status = 'accepted'
      and (
        ai.invitee_user_id = auth.uid()
        or lower(ai.invitee_email) = lower(auth.jwt() ->> 'email')
      )
  )
);

create policy tags_insert_policy on tags
for insert to authenticated
with check (owner_id = auth.uid());

create policy tags_update_policy on tags
for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy tags_delete_policy on tags
for delete to authenticated
using (owner_id = auth.uid());

-- Photo tags
create policy photo_tags_select_policy on photo_tags
for select to authenticated
using (
  exists (
    select 1
    from photos p
    left join album_invites ai on ai.album_id = p.album_id
    where p.id = photo_tags.photo_id
      and p.deleted_at is null
      and (
        p.owner_id = auth.uid()
        or (
          ai.status = 'accepted'
          and (
            ai.invitee_user_id = auth.uid()
            or lower(ai.invitee_email) = lower(auth.jwt() ->> 'email')
          )
        )
      )
  )
);

create policy photo_tags_insert_policy on photo_tags
for insert to authenticated
with check (
  exists (
    select 1
    from photos p
    join tags t on t.id = photo_tags.tag_id
    where p.id = photo_tags.photo_id
      and p.owner_id = auth.uid()
      and t.owner_id = auth.uid()
  )
);

create policy photo_tags_delete_policy on photo_tags
for delete to authenticated
using (
  exists (
    select 1
    from photos p
    where p.id = photo_tags.photo_id
      and p.owner_id = auth.uid()
  )
);
