# Backend operations runbook

## Local application setup

1. Install the supported Node.js version for the repository and npm.
2. Run `npm ci` from the repository root.
3. Copy `.env.example` to `.env.local` and provide the required values through an approved secret manager/local environment. Never commit `.env.local` or print key contents.
4. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Set `SUPABASE_SERVICE_ROLE_KEY` only in trusted server environments; it is required for username lookup and signup with an avatar.
5. Start with `npm run dev`. The app uses the configured Supabase project; never point local code at production unintentionally.

## Local quality checks

```powershell
npm run typecheck
npm run test
npm run lint
npm run build
```

Scripts are defined in `package.json`. Run the narrowest relevant check for a change.

## Supabase access and project linking

- The verified configured project reference is `etpbgiqnmpfwrofwqcyi`; confirm it independently before every administrative operation.
- Supabase CLI was not installed in the audited workspace, and `supabase/config.toml` is absent. The local project-ref file is not a substitute for CLI authentication or a database connection.
- Obtain CLI installation/authentication instructions from the project's approved setup documentation. Authenticate locally through the approved mechanism; do not paste access tokens or passwords into chat, command output, source files, or this runbook.
- Do not link or run management commands until project identity and intended environment have been confirmed. A GitHub/Vercel login is not Supabase authorization.

## Migration operations

1. Review all SQL in `supabase/migrations/` and its target project before deployment.
2. Determine applied migration history using an authorized method; it was unavailable in this audit.
3. Apply migrations first to an isolated staging project and test Auth, RLS, functions, Storage policies, and application flows.
4. Use the approved deployment pipeline for production only after review, backup confirmation, and explicit release authorization.
5. Do not run `db reset`, `db push`, destructive SQL, or broad grant/policy changes against production as an audit shortcut.
6. Prefer a new corrective migration over editing a migration already applied to shared environments.

The repository currently has traditional ordered migrations, no `supabase/config.toml`, no seed file, and no declarative schema directory.

## Type generation

No generated database type file was found and Supabase CLI was unavailable. Once CLI access is approved, generate types from the intended development/staging project to a temporary output file first, review table/view/function diffs, then integrate them without overwriting hand-maintained types blindly. Example CLI shape (not executed):

```text
supabase gen types typescript --project-id <verified-project-ref> --schema public
```

Do not treat API OpenAPI metadata as a substitute for generated database types; it omits constraints and relationship details.

## RLS and CRUD testing

- Use an isolated staging project and dedicated synthetic accounts.
- Test anonymous access, two authenticated users, owner reads/writes, and cross-owner denial. Do not use the service-role key to validate user RLS.
- Keep each test scoped to known synthetic UUIDs and define cleanup before creating data.
- PostgREST calls do not create a transaction spanning multiple requests. Do not claim rollback safety unless a single transaction is guaranteed by the chosen method.
- Do not test create/update/delete on production data without explicit approval.

## Storage operations

- Use the Supabase Storage API, never SQL against `storage.objects` for file operations.
- Store avatars only in `avatars/<user-uuid>/...`; this bucket is public.
- Enforce the 8 MiB and JPEG/PNG/WebP constraints server-side and scope writes to the authenticated user's folder.
- Do not place backups or private files in the public avatar bucket.
- No file upload, deletion, or object-listing test was performed during this audit.

## Deployment and recovery

- Deploy application and database changes as separate, reviewed release steps; verify the live migration version and RPC body used by public shares.
- Confirm managed database backup/PITR coverage and restoration ownership with the project administrator before production schema changes.
- Have a forward-fix or restore plan before applying DDL. Not every operation is safely reversible, and API requests do not share an implicit transaction.
- No production migration or deployment was performed or verified during this audit.

## Troubleshooting

| Symptom | Checks |
|---|---|
| App says cloud configuration is missing/invalid | Verify URL and publishable key are configured; do not print them. Check `src/lib/supabase/env.ts`. |
| Username sign-in unavailable | Confirm the server-only service key is configured; never expose it to client code. |
| Profile missing after signup | Inspect Auth trigger health and migration history through authorized SQL; do not create or modify production rows manually as a shortcut. |
| Dashboard says workspace could not load | Check profile, `list_user_tracks`, share query grants, and `get_dashboard_stats` error; validate live migrations and function privileges. |
| Public share fails | Check token route, `get_public_share` live body/ACL, public URL configuration, and logs; no live RPC test was performed here. |
| Avatar upload fails | Verify bucket metadata, supported MIME/size, user's UUID folder policy, and profile update result. Avoid direct Storage SQL changes. |
| Type generation fails | Confirm the CLI version, project link/authentication, schema access, and output target; do not paste credentials into logs. |
