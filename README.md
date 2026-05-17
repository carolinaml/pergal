# AI Virtual Album

Cross-platform AI-powered virtual album built with Expo (iOS, Android, Web) and Supabase.

## Goals
- Shared codebase for mobile and web.
- Zero-server-cost for binary files by delegating storage to user-owned Google Drive or iCloud.
- Private-by-default access with invitation-based sharing.
- AI agents for event grouping, tag suggestion, web rendering optimization, and privacy checks.

## Workspace
- apps/mobile: Expo app for iOS and Android.
- apps/web: Minimal web app shell for shared albums.
- packages: Shared modules (types, UI, networking, data, agents, connectors).
- supabase: SQL migrations and edge functions.
- docs: Architecture and implementation guides.

## Quick Start
1. Install dependencies.
2. Configure Supabase project and auth providers.
3. Run SQL migrations in order.
4. Add OAuth credentials for Google and Apple.
5. Start mobile and web apps.
