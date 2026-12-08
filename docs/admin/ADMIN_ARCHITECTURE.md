# Admin Control Center architecture

## Status and scope

This is the current implementation design for the Learning Quest admin workspace. The UI, server-side guards, RPC wrappers, and forward migration are present locally. The migration has **not** been applied to Supabase, and no production or staging verification has been completed. Do not treat the routes as operational until the migration is reviewed, applied through the approved deployment process, and tested in an isolated environment.

The console currently provides:

- Product overview and daily trend summaries.
- Searchable, filterable, paginated user, track, activity, share-link, and audit lists.
- User detail with profile, learning progress, recent sessions, activity, tracks, and active share links.
- Profile display-name/username edits, admin/tester role changes, and share-link revocation.
- Server-rendered reads through authenticated Supabase RPCs, with separate database permission checks.

Account suspension/deletion, content CRUD, learning-progress correction/reset, and rewards are not implemented. Current tables do not include an account status/suspension model or rewards ledger; writing those actions without a separately designed data and recovery model would be unsafe.

## Request and trust boundaries

```mermaid
flowchart LR
  Browser[Admin browser] --> Route[Next.js admin route]
  Route --> Session[Supabase SSR session]
  Session --> Membership[Caller own admin_memberships row]
  Route --> ServerGuard[Server permission guard]
  ServerGuard --> RPC[Authenticated SECURITY DEFINER RPC]
  RPC --> DBGuard[auth.uid permission assertion]
  DBGuard --> Data[(Learning Quest tables)]
  RPC --> Audit[(admin_audit_log)]
```

- `src/app/admin/layout.tsx` loads the verified current user and membership before rendering the workspace. Signed-out users are sent to `/auth`; users without a privileged membership do not receive admin pages.
- Membership lookup uses the user's normal session and the RLS policy that only returns that caller's row. The UI does not use a service-role Supabase client.
- Read queries are server-only. Page wrappers call `requireAdminPermission(s)` before invoking an RPC; the SQL RPC independently checks `auth.uid()` against `admin_memberships`.
- Protected mutations are Next.js Server Actions that call database RPCs. The database is the authorization authority and records action outcomes. Client-side confirmations are UX only, not a security boundary.
- `admin_audit_log` is readable only with `audit.read`. Ordinary privileged users cannot insert/update/delete audit rows through table grants. The database-owned write function is restricted from direct authenticated execution.
- The manual bootstrap template is an operator procedure, not a route or public RPC. It requires a separately verified Auth UUID and was not executed.

## Data and database API

The local forward migration `supabase/migrations/20261215000000_admin_control_center.sql` adds:

- `admin_memberships`: one privileged role per Auth user (`admin` or `tester`), with a constrained permission list. Ordinary users have no membership row and are treated as `member` in directory views.
- `admin_audit_log`: append-style action history with actor, target, result, before/after values, metadata, and timestamp.
- Permission helpers and ten authenticated RPCs: overview, users list/detail, tracks list, activity list, share list, audit list, profile update, role update, and share revocation.

All RPCs use `SECURITY DEFINER` with a fixed `search_path`, explicit permission assertions, and bounded pagination where applicable. Profile updates validate username/display-name constraints and handle uniqueness conflicts. Role updates prevent self-change and protect the final administrator. Share revocation removes the share row and writes an audit event.

Database behavior is currently supported by source review only. The migration has not been executed against PostgreSQL; syntax, underlying schema assumptions, grants, RLS behavior, and race conditions still need staging verification.

## Main implementation files

- `src/app/admin/`: protected layout, routes, action handlers, loading/error states, and scoped styles.
- `src/lib/admin/`: membership/permission checks, typed RPC contracts, query helpers, and display helpers.
- `src/components/admin/`: navigation shell, forms, share action, pagination, and trend chart.
- `supabase/migrations/20261215000000_admin_control_center.sql`: proposed database foundation.
- `supabase/admin/bootstrap-admin.template.sql`: manual one-time initial provisioning template.

## Operational constraints

- Never put an Auth password, service-role key, or real user's raw identifier in client code or committed setup instructions.
- Verify the target project and migration history before considering deployment. Live production catalog and SQL access were unavailable during this work.
- Use an isolated staging project and synthetic accounts for SQL, role, RLS, and action testing. Production CRUD tests were not performed.
- Review migration ordering with the project owner: its timestamp follows the currently checked-out latest migration, but remote history is unknown.
- If the migration is rolled back, account for memberships/audit records and routes depending on them. Do not drop these tables as an ad hoc rollback.
