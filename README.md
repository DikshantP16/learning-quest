# Learning Quest — Next.js + Supabase

The Next.js app lives in this folder so the existing browser-only prototype at the workspace root remains available for exporting local data. Use this folder as the Vercel project root.

## Stack and structure

- Next.js App Router, React, and TypeScript
- Supabase Auth for accounts and password resets
- Supabase Postgres with owner-scoped row-level security for profiles and tracks
- Supabase Storage for profile images
- New public share links resolve by an unguessable token and refresh current progress every five seconds through a narrowly scoped database function; legacy embedded snapshots remain static
- Vercel deployment; the app does not require a separate Vite server

```text
next-app/
  src/app/                 routes, server actions, auth callback
  src/components/          landing page, dashboard, avatar crop, public share
  src/lib/                 validation, track types, Supabase clients
  supabase/migrations/     schema, RLS, storage policies, live share RPC
  .env.example             names of required environment variables only
```

## Existing Supabase project: check before applying

No Supabase URL, project reference, environment file, or credentials were present in the workspace when this app was scaffolded. I have **not** created a Supabase project, connected to the existing one, or applied a migration. The existing project still needs a suitability check before setup.

The project is suitable if it is the intended Learning Quest project, has Supabase Auth/Postgres/Storage available, and does not already have conflicting `public.profiles`, `public.tracks`, `public.shares`, or `public.legacy_imports` tables, an `on_auth_user_created` trigger, or an `avatars` bucket with a different privacy policy. Review the migration against its current schema and back up any existing data before running it. Do not apply it blindly to a project already containing Learning Quest data.

The migrations in [`supabase/migrations/`](./supabase/migrations/) define the schema, security policies, and share functions. Apply them in order; live share updates specifically require [`20261213000000_live_public_shares.sql`](./supabase/migrations/20261213000000_live_public_shares.sql).

## Local setup

1. In Supabase, inspect the existing project's schema and Auth settings first. If it is suitable, apply all migrations in order in its SQL editor (or with the Supabase CLI after linking the confirmed project).
2. Copy `.env.example` to `.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL`.
4. Set `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` for server-side username-to-email resolution and optional signup-photo storage. It is server-only: never prefix it with `NEXT_PUBLIC`, commit it, or send it in chat.
5. Add `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/update-password` to the Supabase Auth redirect allowlist. Add the eventual Vercel URLs there after deployment.
6. From `next-app/`, run:

   ```powershell
   npm install
   npm run dev
   ```

   Open `http://localhost:3000`.

Useful checks:

```powershell
npm run lint
npm run typecheck
npm run build
```

## Move browser-stored data

The old app's data is scoped to the browser origin where it was used. Keep that origin available (if needed, run `py -m http.server 8765 --bind 127.0.0.1` from the workspace root, then use the exact same host and port the data was originally stored under) and:

1. Open the old app at the same origin (for example `http://127.0.0.1:8765` if that is where the data was created) and sign in.
2. Choose **Download account backup** in the old app. The JSON contains the profile, username, avatar, tracks, modules, topics, challenges, and completion state. It deliberately contains no password or password hash; keep the file private.
3. In the new app, create a Supabase account using the same email and username. Confirm the email if Supabase requires it.
4. In the dashboard, choose **Import old backup** and upload that file. The importer validates it, requires the matching account identity, and upserts tracks and valid legacy read-only share snapshots by their stable IDs. Re-importing the same file will not create duplicates.

For reliable Vercel uploads, the legacy backup importer accepts files up to 3 MB. If a backup is larger, export/import tracks separately using the track JSON tools; the account backup is not deleted or changed.

The old prototype remains in the workspace root; its `app.js`, `styles.css`, and `index.html` have not been replaced by the Next app.

## Vercel deployment

1. Put the workspace in a Git repository and push it to a provider supported by Vercel.
2. Import that repository in Vercel and set **Root Directory** to `next-app`. Vercel detects Next.js and builds with `npm run build`.
3. Add the four environment variables from `.env.example` in Vercel project settings. Keep the service-role value server-only.
4. Deploy, add the resulting `*.vercel.app` URL to `NEXT_PUBLIC_SITE_URL` and Supabase's Auth redirect allowlist, then redeploy.

Vercel and Supabase offer free tiers subject to their current usage limits and terms; a free domain or plan does not guarantee unlimited use. No Vercel project, domain, or deployment is configured yet.
