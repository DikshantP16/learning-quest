# Backend architecture

## Evidence and scope

This reference reflects the checked-out repository and the Supabase project configured locally. Repository claims come from `src/` and `supabase/migrations/`; live claims are limited to read-only Supabase REST/OpenAPI and Storage API responses. No production writes, migrations, or user-row reads were performed. The live SQL catalog, policies, triggers, and migration history were not accessible, so local migrations are not proof of the deployed database definition.

## System overview

Learning Quest is a Next.js App Router application. Authenticated pages and Server Actions use a cookie-aware Supabase SSR client. SQL RPCs persist tracks and progress; direct table reads are used for profiles and share listings. The public share page uses the publishable key and a token-scoped RPC. Avatar images are the only observed Storage feature.

```mermaid
flowchart LR
  Browser[Browser UI] -->|Server Components and Server Actions| Next[Next.js App Router]
  Next -->|SSR cookies plus publishable key| Auth[Supabase Auth]
  Next -->|authenticated PostgREST RPC and table queries| API[Supabase Data API]
  API --> DB[(PostgreSQL public schema)]
  Next -->|server-only service role: username lookup and signup avatar| Admin[Supabase Admin client]
  Admin --> API
  Browser -->|public share token| SharePage[Public share page]
  SharePage -->|get_public_share RPC| API
  SharePage -->|poll every 5 seconds| ShareAPI[Next.js share refresh route]
  ShareAPI -->|get_public_share RPC| API
  Next -->|avatar upload and public URL| Storage[Supabase Storage: avatars]
  Storage --> Browser
```

## Application layers

| Layer | Responsibility | Evidence |
|---|---|---|
| UI | Auth forms, dashboard, track editor/import/export, task/challenge toggles, avatar cropper, share view | `src/components/` |
| Server rendering | Reads current user, profile, tracks, and shares; renders dashboard | `src/app/page.tsx` |
| Server Actions | Auth, profile, track payload, task/challenge progress, study-session, avatar, and share operations | `src/app/actions.ts` |
| Supabase SSR client | Cookie-backed authenticated requests | `src/lib/supabase/server.ts`, `src/proxy.ts` |
| Admin client | Server-only username lookup and signup-avatar upload/profile update | `src/lib/supabase/admin.ts` |
| Database | Relational learning content, progress, sessions, events, and share tokens; business logic in SQL functions/triggers | `supabase/migrations/` |
| Storage | Public avatar bucket; no backup or track-file bucket observed | migration `20261206000000_learning_quest.sql` |

## Authentication and trust boundaries

- Signup, password login/reset, verification resend, and sign-out use Supabase Auth through Server Actions.
- A trigger creates `public.profiles` after an Auth user insert. The latest local version normalizes a requested username or derives an available candidate from the email local-part.
- `src/proxy.ts` refreshes auth claims/cookies. Protected data actions independently call `auth.getUser()` before RPCs.
- `SUPABASE_SERVICE_ROLE_KEY` is consumed only in `src/lib/supabase/admin.ts`, which is marked `server-only`. The service-role key was present locally but never printed or included in documentation.
- Public shares intentionally expose selected profile and learning-track data to anyone possessing the token. The RPC is `SECURITY DEFINER` in local migrations and filters by the share token.
- The avatar bucket is public. Avatar paths/URLs are therefore not private data.
- The publishable key can call the Data API but does not itself authorize access to owner-scoped tables. An anonymous zero-row profile read was rejected by the live API.

## Data flow and consistency

Dashboard initialization calls `list_user_tracks`, reads the current user's profile and share rows, and calls `get_dashboard_stats`. The dashboard RPC result is currently discarded; only its error is checked. Track edits and task/challenge completion are persisted by RPCs and then reflected in React state.

Public links use a 12-character token. The latest local migration changes `get_public_share` to assemble current track/progress rows. The share client polls the app refresh endpoint every five seconds; this is polling, not Supabase Realtime. The existence of the RPC in the live API catalog does not prove that the latest function body has been deployed.

## Major design decisions and gaps

- A JSON RPC (`save_track_payload`) atomically replaces a track's nested content. Database foreign keys provide cascade/set-null behavior.
- Topics and questions are stored as content only; no completion state or progress table exists.
- Rewards are accepted by import/export schemas but not persisted by the SQL payload functions; reads return an empty array.
- AI creation is a prompt-copy/import workflow, not an integrated AI provider.
- Study-session RPCs and Server Actions exist, but no current UI call site was found.
- Legacy query-string snapshots (`/?share=...`) are immutable. Token-based `/share/[token]` links are intended to be live after the latest migration is deployed.
- There is no account-deletion workflow or individual share-revocation action in the observed UI.

## Environment configuration

Required application settings are `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Username sign-in and signup with an avatar also require server-only `SUPABASE_SERVICE_ROLE_KEY`. Values must be configured in the deployment environment and must not be committed. `.env.local` is ignored and not tracked. Project reference verification matched `etpbgiqnmpfwrofwqcyi`.

## Dependencies

The package manifest uses Next.js 16.5.0, React 19.3.1, `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.120.0, Zod 4, TypeScript, Vitest, and ESLint. The repository has an npm lockfile.

## Current live verification boundary

The live Supabase REST/OpenAPI and Storage APIs were reachable with the locally configured server key. The API metadata exposed 12 application table endpoints, one view endpoint, and 13 RPC endpoints. The one live-only RPC path is `rls_auto_enable`; its definition and ACL were not inspected and it was not invoked. One Storage bucket, `avatars`, was confirmed. A CLI, database password, management access token, and direct SQL connection were unavailable. See [MIGRATION_AND_SCHEMA_DRIFT.md](./MIGRATION_AND_SCHEMA_DRIFT.md) and [BACKEND_AUDIT_SUMMARY.md](./BACKEND_AUDIT_SUMMARY.md).
