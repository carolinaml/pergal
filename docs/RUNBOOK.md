# Runbook

## Local setup
1. Install dependencies from workspace root.
2. Set Supabase environment variables.
3. Apply SQL migrations in order 0001 -> 0004.
4. Start mobile app: npm run dev:mobile
5. Start web app: npm run dev:web

## Web Supabase env
- Copy [apps/web-app/.env.example](apps/web-app/.env.example) to `.env.local` in the web app workspace.
- Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- Without those values, the web gallery runs in demo mode.

## Next tasks
- Implement Google and Apple auth wiring in client.
- Implement delegated storage connectors.
- Implement edge function business logic.
