# Backend audit summary

## Executive summary

The application has a coherent Supabase-backed baseline: Auth, owner-scoped relational tracks, task/challenge progress, SQL RPCs, and a public avatar bucket. The local migrations express RLS on every application table and use ownership-aware `SECURITY DEFINER` functions. This audit could not verify the live SQL catalog, policies, triggers, migration history, authenticated CRUD, or whether the latest live-share migration is deployed. Therefore this is a source-backed architecture audit with limited live API metadata—not a complete production certification.

## Counts

| Object | Local migration count | Live evidence |
|---|---:|---|
| Application tables at backend-audit snapshot | 12 | 12 public table endpoints exposed; names/basic column types align |
| Views | 1 | `track_progress` endpoint exposed; service-key zero-row read returned 403 |
| Unique local function names | 15 (12 RPCs + 3 trigger functions) | 13 RPC endpoints exposed, including one unexplained remote-only path |
| Triggers | 6 | Live trigger count/definitions not accessible |
| Storage buckets | 1 | One bucket, `avatars`, verified |
| RLS-enabled tables | 12/12 in local DDL | Live policies/RLS state unverified |
| Local table policies | 13 (plus 4 Storage policies) | Live policy count/expressions not accessible |

The live API counts are exposed PostgREST objects, not a complete PostgreSQL catalog inventory.

## Subsequent local admin-console work

After this read-only audit, the repository added `20261215000000_admin_control_center.sql`, which proposes two more tables (`admin_memberships`, `admin_audit_log`) and ten admin RPCs. This migration has **not** been applied or verified remotely. The 12-table live count above remains evidence from the audit snapshot; it must not be interpreted as proof that the remote database includes the proposed admin tables or functions. See [the admin QA report](../admin/ADMIN_QA_REPORT.md) for implementation and verification limits.

## Access matrix

| Capability | Status | Evidence |
|---|---|---|
| Read project metadata | PARTIALLY AVAILABLE | Configured project reference and URL matched expected ref; no management API |
| Inspect database schema | PARTIALLY AVAILABLE | PostgREST OpenAPI exposed public API objects only |
| List tables | VERIFIED | 12 application table endpoints in live API metadata |
| Inspect columns | PARTIALLY AVAILABLE | Names/basic types visible; nullability/defaults/constraints unavailable |
| Inspect foreign keys | BLOCKED BY PERMISSION | Local migrations only |
| Inspect indexes | BLOCKED BY PERMISSION | Local migrations only |
| Inspect RLS policies | BLOCKED BY PERMISSION | Local policies readable; live catalog unavailable |
| Inspect database functions | PARTIALLY AVAILABLE | RPC endpoint names visible; definitions/ACLs unavailable |
| Inspect triggers | BLOCKED BY PERMISSION | Local trigger definitions only |
| Inspect views | PARTIALLY AVAILABLE | `track_progress` exposed; local definition available; live definition unavailable |
| Inspect Storage buckets | VERIFIED | Storage API returned one bucket and its public/size/MIME settings |
| Read migration history | NOT AVAILABLE | No Supabase CLI, management token, or SQL connection |
| Execute read-only SQL | NOT AVAILABLE | No SQL connection/client or database credentials available |
| Execute controlled CRUD tests | NOT TESTED | No verified staging project or test account; production writes prohibited |
| Inspect Edge Functions | NOT AVAILABLE | No local Edge Functions; remote management access unavailable |
| Generate database types | NOT AVAILABLE | No CLI/catalog access; no existing generated types |

## Actual checks and CRUD

- REST OpenAPI: HTTP 200 with the server-side key; no secret values were printed.
- Zero-row profile read: server-side key returned HTTP 200; publishable unauthenticated request returned HTTP 401 `permission denied for table profiles`.
- Zero-row `track_progress` read: server key returned HTTP 403 `permission denied for view track_progress`.
- Storage bucket metadata: HTTP 200; no objects were listed or modified.
- Auth health: HTTP 200, which confirms only endpoint health, not an Auth flow.
- No Create, Update, Delete, authenticated-user CRUD, RPC business operation, or Storage object operation was tested.

## Application features genuinely connected in source

- Auth signup/login/logout/password reset and cookie/session refresh; sign-in accepts email or username. Signup checks username availability and the latest local migration rejects explicitly requested duplicate usernames. Supabase Auth handles email uniqueness; neither the Auth flow nor the new migration was verified live.
- Profile/theme updates and public avatar upload/retrieval.
- Track save/import and task/challenge progress through RPCs.
- Track deletion, token share creation, and token public-read route.
- Study-session RPCs and Server Actions exist but have no UI caller.
- Topic completion, question progress, database-backed rewards, AI provider calls, full-account backup/restore, arbitrary file uploads, and account deletion are not implemented.
- `get_dashboard_stats` is queried but its returned statistics are discarded.
- Public shares poll every five seconds in the app; live behavior depends on an unverified migration deployment. The share summary omits challenge completion from its step percentage.

## Alignment and relationship coverage

- Local and live API table names/basic column types align within the exposed public API surface.
- Remote schema constraints, FKs, indexes, policies, triggers, function bodies, and migration versions remain unknown; migration alignment cannot be certified.
- All 19 local FK declarations are mapped in [DATABASE_RELATIONSHIPS.md](./DATABASE_RELATIONSHIPS.md); remote FK parity and orphan counts are unverified.

## Top five security/integrity risks

1. **High / unknown:** remote-only `rls_auto_enable` RPC; definition and grants must be inspected through an authorized read-only catalog channel. It was not invoked.
2. **High / verification gap:** no live inspection of RLS policies, function bodies, grants, or migration history.
3. **Medium:** task/challenge XP can be repeatedly awarded through completion toggles or by importing/copying already-completed content; ending a session awards a fixed 50 XP regardless of duration.
4. **Medium:** public token shares lack a dedicated revocation UI/action; token contents intentionally expose selected profile and learning data.
5. **Medium:** avatar bucket is publicly readable; replaced random-named avatars and some failed profile updates can leave objects behind.

Additional integrity issue: `start_study_session` does not verify that an optional module belongs to the selected track, although it verifies both are owned by the caller. The session actions currently have no UI caller.

## Top five scalability concerns

1. `list_user_tracks` returns every owned track with nested payloads and no pagination.
2. Share pages poll full payloads every five seconds; traffic grows with concurrent viewers.
3. Explicit module/task/challenge position indexes duplicate unique indexes.
4. Some owner/FK lookup columns lack dedicated indexes; confirm query plans before changing.
5. `activity_events` is unbounded, and the dashboard performs an unused aggregate RPC per load.

See [BACKEND_SCALABILITY_ROADMAP.md](./BACKEND_SCALABILITY_ROADMAP.md) for staged actions and measurement gates.

## Generated documentation

1. [BACKEND_ARCHITECTURE.md](./BACKEND_ARCHITECTURE.md)
2. [DATABASE_SCHEMA_REFERENCE.md](./DATABASE_SCHEMA_REFERENCE.md)
3. [DATABASE_RELATIONSHIPS.md](./DATABASE_RELATIONSHIPS.md)
4. [RLS_SECURITY_MATRIX.md](./RLS_SECURITY_MATRIX.md)
5. [DATABASE_FUNCTIONS_AND_TRIGGERS.md](./DATABASE_FUNCTIONS_AND_TRIGGERS.md)
6. [STORAGE_ARCHITECTURE.md](./STORAGE_ARCHITECTURE.md)
7. [CRUD_VERIFICATION_REPORT.md](./CRUD_VERIFICATION_REPORT.md)
8. [APPLICATION_DATA_FLOW.md](./APPLICATION_DATA_FLOW.md)
9. [MIGRATION_AND_SCHEMA_DRIFT.md](./MIGRATION_AND_SCHEMA_DRIFT.md)
10. [BACKEND_SCALABILITY_ROADMAP.md](./BACKEND_SCALABILITY_ROADMAP.md)
11. [BACKEND_OPERATIONS_RUNBOOK.md](./BACKEND_OPERATIONS_RUNBOOK.md)
12. [BACKEND_AUDIT_SUMMARY.md](./BACKEND_AUDIT_SUMMARY.md)

## Outstanding checklist

### Critical

- [ ] Obtain read-only SQL catalog access and inspect the live-only `rls_auto_enable` function definition and execute grants.
- [ ] Verify deployed RLS policies, `SECURITY DEFINER` function bodies/ACLs, and migration history before asserting production security or drift status.

### High

- [ ] Run authenticated owner/cross-owner CRUD and Storage policy tests in an isolated staging project.
- [ ] Verify that the latest live-share migration is applied and test token-based public reads in staging.
- [ ] Decide and enforce XP idempotency semantics.

### Medium

- [ ] Add share revocation and align share-page challenge metrics.
- [ ] Remove or consume the unused dashboard stats result; review duplicate/missing indexes with staging query plans.
- [ ] Define avatar replacement/account cleanup and a real backup/restore strategy.
- [ ] Generate/review database types after authorized schema access is available.

### Low

- [ ] Revisit pagination, activity retention, polling cadence, and event scaling after collecting production workload measurements.
