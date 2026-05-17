# Edge Functions Usage

## Required environment variables
- SUPABASE_URL
- SUPABASE_ANON_KEY (for user-context functions)
- SUPABASE_SERVICE_ROLE_KEY (for maintenance jobs)
- LINK_HEALTH_CRON_KEY (for health check authorization)

## resolve-photo-link
- Path: supabase/functions/resolve-photo-link
- Method: POST
- Auth: Bearer access token (required)
- Body:
{
  "photoId": "<photo-uuid>"
}

Expected behavior:
- 200 with provider link if user has access (owner or invited via RLS).
- 404 if photo does not exist or access is denied.
- 410 if photo is deleted or unavailable.

## search-photos-by-tag
- Path: supabase/functions/search-photos-by-tag
- Method: POST
- Auth: Bearer access token (required)
- Body example:
{
  "query": "travel",
  "tags": ["beach", "sunset"],
  "mode": "prefix",
  "albumId": "<album-uuid>",
  "limit": 50
}

Expected behavior:
- Multi-tag AND matching.
- Supports exact and prefix matching against normalized tag labels.
- Results are filtered by RLS access.

## link-health-check
- Path: supabase/functions/link-health-check
- Method: POST
- Auth: Header x-cron-key (required)
- Body example:
{
  "sampleSize": 50
}

Expected behavior:
- Probes provider links by HEAD/GET.
- Inserts check rows into link_health_checks.
- Marks photos as unavailable when links are forbidden/missing.
