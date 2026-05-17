# Architecture

- Client: Expo mobile and minimal web shell.
- Backend: Supabase Auth, Postgres, RLS, and Edge Functions.
- Storage: Delegated to user-owned Google Drive or iCloud.
- AI: Organizer, Tagging, Web Visualization, and Privacy agents.

## Core rule
Binary images are not persisted in backend storage. Only references and metadata are persisted.
