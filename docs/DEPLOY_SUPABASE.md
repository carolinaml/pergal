# Supabase Deploy and Local Invocation

## Prerequisites
- Supabase CLI installed and authenticated.
- Docker running (for local Supabase stack).
- `supabase/functions/.env.local` created from `supabase/functions/.env.example`.

## Local lifecycle
- Start stack:
  - `powershell -ExecutionPolicy Bypass -File scripts/supabase-local.ps1 -Action start`
- Check status:
  - `powershell -ExecutionPolicy Bypass -File scripts/supabase-local.ps1 -Action status`
- Reset DB and reapply migrations:
  - `powershell -ExecutionPolicy Bypass -File scripts/supabase-local.ps1 -Action db-reset`
- Serve functions with env:
  - `powershell -ExecutionPolicy Bypass -File scripts/supabase-local.ps1 -Action functions-serve`
- Stop stack:
  - `powershell -ExecutionPolicy Bypass -File scripts/supabase-local.ps1 -Action stop`

## Deploy functions to project
- `powershell -ExecutionPolicy Bypass -File scripts/supabase-local.ps1 -Action functions-deploy`

## Invoke functions locally
### resolve-photo-link
`powershell -ExecutionPolicy Bypass -File scripts/invoke-functions.ps1 -FunctionName resolve-photo-link -Payload '{"photoId":"<photo-uuid>"}' -AnonKey '<anon-key>' -AccessToken '<jwt>'`

### search-photos-by-tag
`powershell -ExecutionPolicy Bypass -File scripts/invoke-functions.ps1 -FunctionName search-photos-by-tag -Payload '{"query":"travel","tags":["friends"],"mode":"prefix","limit":20}' -AnonKey '<anon-key>' -AccessToken '<jwt>'`

### link-health-check
`powershell -ExecutionPolicy Bypass -File scripts/invoke-functions.ps1 -FunctionName link-health-check -Payload '{"sampleSize":25}' -CronKey '<cron-key>'`
