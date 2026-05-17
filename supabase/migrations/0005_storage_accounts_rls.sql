-- Add RLS policies for storage_accounts table
alter table storage_accounts enable row level security;

-- Storage accounts can only be viewed by the owner
create policy storage_accounts_select_policy on storage_accounts
for select to authenticated
using (user_id = auth.uid());

-- Only the user can insert storage accounts
create policy storage_accounts_insert_policy on storage_accounts
for insert to authenticated
with check (user_id = auth.uid());

-- Only the user can update their storage accounts
create policy storage_accounts_update_policy on storage_accounts
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- Only the user can delete their storage accounts
create policy storage_accounts_delete_policy on storage_accounts
for delete to authenticated
using (user_id = auth.uid());

-- Create a unique index to prevent duplicate provider connections per user
create unique index if not exists idx_storage_accounts_user_provider
on storage_accounts(user_id, provider)
where status = 'active';
