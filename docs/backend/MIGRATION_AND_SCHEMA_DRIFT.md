# Migration inventory and schema drift

## Migration system

The repository uses traditional ordered SQL migrations in `supabase/migrations/`. No declarative schema directory, seed file, Edge Function directory, or `supabase/config.toml` was found. A local `supabase/.temp/project-ref` exists and matches `etpbgiqnmpfwrofwqcyi`.

| Migration | Local purpose |
|---|---|
| `20261206000000_learning_quest.sql` | Base 12 tables, indexes, RLS policies, avatar bucket/policies, functions and triggers |
| `20261207000000_backend_stability.sql` | `list_user_tracks`, `track_progress` view, replacement `save_track_payload` |
| `20261208000000_server_role_access.sql` | Table grants for `service_role` |
| `20261209000000_auth_hardening.sql` | Signup username normalization/reserved-name validation |
| `20261210000000_resilient_auth_trigger.sql` | Signup trigger fallback username generation |
| `20261211000000_short_share_tokens.sql` | Converts share token to short URL-safe text token |
| `20261212000000_public_share_completion_dates.sql` | Adds completion timestamps to share snapshots |
| `20261213000000_live_public_shares.sql` | Replaces public-share RPC with live track/progress assembly |
| `20261214000000_enforce_unique_requested_usernames.sql` | Rejects explicitly requested duplicate/reserved usernames in the signup profile trigger |
| `20261215000000_admin_control_center.sql` | Proposes admin memberships/audit tables and permission-checked admin RPCs; **not applied or remotely verified** |

The username and admin-control-center migrations were inspected but not applied, replayed, reset, or synchronized by this work. Their production status is unknown. The admin migration adds two local-source tables beyond the 12-table backend-audit snapshot; remote schema counts remain unchanged/unknown until verified through an authorized catalog channel.

## Live comparison

| Observation | Evidence | Conclusion |
|---|---|---|
| Project reference | Local environment URL and project-ref file match the expected project | Target identity verified; values not copied here |
| Tables | Live public REST/OpenAPI exposed the same 12 application table names as local DDL | Names align in the exposed API; not a full catalog comparison |
| Columns and types | OpenAPI exposes column names and basic types for those tables | Names/types appear aligned; nullability/defaults/constraints are not exposed |
| View | Live API exposes `track_progress`; service-key zero-row SELECT returned 403 | View exists in API catalog; direct service-role privilege is not granted/available |
| RPCs | 13 live RPC paths; 12 match local public RPC names, plus `rls_auto_enable` | One remote-only API function needs catalog investigation |
| Storage | Live API reports one public `avatars` bucket, 8 MiB, JPEG/PNG/WebP | Matches local bucket setup metadata |
| Policies/triggers/indexes/function bodies | No direct SQL/catalog path | Not compared |
| Migration history | No CLI, management token, or SQL connection | Applied migration versions and drift cannot be determined |

The live `track_progress` permission result is consistent with local grants: the local view grants SELECT to `authenticated`, while the service-role migration grants only the 12 tables, not the view. It is not by itself evidence that the view definition drifted.

The live-only `rls_auto_enable` function is not present in the repository. Its existence in OpenAPI does not reveal its body or ACL. Do not call it or remove it without read-only catalog evidence and a reviewed change.

## Drift assessment

- **Confirmed:** API object names and basic column types visible through PostgREST align with local application tables; one additional live RPC path exists.
- **Unresolved:** Whether all nine migrations have been applied; exact remote DDL, RLS policies, triggers, indexes, function definitions/privileges, and migration history.
- **Not inferred:** OpenAPI endpoint availability does not prove that the local `get_public_share` body from the latest migration is deployed.
- **Production status:** No deployment or migration was initiated or verified as part of this audit.

## Recommended migration workflow

1. Establish read-only catalog access and inspect migration history before proposing schema changes.
2. Resolve the remote-only RPC's owner, definition, execute grants, and purpose; record approved provenance.
3. Keep the existing chronological migration approach unless a deliberate migration-tool change is approved. Do not mix declarative schema and migration workflows casually.
4. For each change, create a forward-only migration, review SQL and affected RLS/FKs/indexes, and test against an isolated staging project.
5. Apply only through the team's approved deployment process with a verified backup and rollback/recovery plan.
6. Re-query schema, privileges, and migration history after deployment. Generate types from the verified target and review the diff.

No automatic remote/local synchronization was run.
