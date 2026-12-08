# RLS security matrix

## Scope and trust boundary

All policy definitions below are from local migrations. They are **not verified against the live SQL catalog**. The live API rejected anonymous direct `profiles` and `track_progress` zero-row reads; no authenticated-user policy test was possible. Local DDL enables RLS on all 12 application tables.

`anon` means an unauthenticated publishable-key request. `authenticated` means a user JWT. `service_role` is a server-side elevated key; local migration grants all table privileges to it. Never use it in browser code.

## Table operation matrix (local source)

| Table | anon SELECT | authenticated SELECT | INSERT | UPDATE | DELETE | Policy / assessment |
|---|---|---|---|---|---|---|
| `profiles` | No table grant/policy | Own `id` only | No direct grant; profile trigger inserts | Own row, columns `username`, `display_name`, `avatar_path`, `theme` only | No direct grant | `Profiles are private to owner`; `Owners update profile` |
| `tracks` | No | Own `owner_id` | Own owner | Own owner | Own owner | `Owners manage tracks`, `FOR ALL` |
| `track_modules` | No | Via parent track owner | Parent track owner | Parent track owner | Parent track owner | `Owners manage modules`, parent track exists and belongs to `auth.uid()` |
| `track_topics` | No | Via module/track owner | Parent track owner | Parent track owner | Parent track owner | `Owners manage topics`, joins module to owner track |
| `track_questions` | No | Via module/track owner | Parent track owner | Parent track owner | Parent track owner | `Owners manage questions`, joins module to owner track |
| `track_tasks` | No | Via module/track owner | Parent track owner | Parent track owner | Parent track owner | `Owners manage tasks`, joins module to owner track |
| `track_challenges` | No | Via parent track owner | Parent track owner | Parent track owner | Parent track owner | `Owners manage challenges`, parent track owner |
| `track_task_progress` | No | Own `user_id` | Own user and task's track owned by caller | Own user and task's track owned by caller in check | Own user | `Users manage own task progress` |
| `track_challenge_progress` | No | Own `user_id` | Own user and challenge's track owned by caller | Own user and challenge's track owned by caller in check | Own user | `Users manage own challenge progress` |
| `study_sessions` | No | Own `user_id` | Own user and referenced track owned by caller | Same check | No authenticated DELETE grant | `Users manage own study sessions`; table grant is SELECT/INSERT/UPDATE |
| `activity_events` | No | Own `user_id` | No direct grant | No direct grant | No direct grant | `Users read own activity`; local functions insert events |
| `track_shares` | No direct table access; token RPC is public | Own `owner_id` | Own owner and track | Policy checks owner, but no authenticated UPDATE grant | Own owner | `Owners manage shares`; table grant is SELECT/INSERT/DELETE |

For service role, `20261208000000_server_role_access.sql` grants all privileges on the 12 tables. Service-role requests bypass normal row policies by design; this role must remain server-only.

## Policy predicates (local source)

| Policy | Roles / commands | `USING` | `WITH CHECK` |
|---|---|---|---|
| `Profiles are private to owner` | authenticated SELECT | `auth.uid() = id` | — |
| `Owners update profile` | authenticated UPDATE | `auth.uid() = id` | `auth.uid() = id` |
| `Owners manage tracks` | authenticated ALL | `auth.uid() = owner_id` | `auth.uid() = owner_id` |
| `Owners manage modules` | authenticated ALL | a `tracks` row with `id = track_id` and `owner_id = auth.uid()` exists | same |
| `Owners manage topics` | authenticated ALL | joined `track_modules`/`tracks` row for `module_id` belongs to `auth.uid()` | same |
| `Owners manage questions` | authenticated ALL | joined `track_modules`/`tracks` row for `module_id` belongs to `auth.uid()` | same |
| `Owners manage tasks` | authenticated ALL | joined `track_modules`/`tracks` row for `module_id` belongs to `auth.uid()` | same |
| `Owners manage challenges` | authenticated ALL | a parent `tracks` row for `track_id` belongs to `auth.uid()` | same |
| `Users manage own task progress` | authenticated ALL | `auth.uid() = user_id` | `auth.uid() = user_id` and referenced task -> module -> track belongs to caller |
| `Users manage own challenge progress` | authenticated ALL | `auth.uid() = user_id` | `auth.uid() = user_id` and referenced challenge -> track belongs to caller |
| `Users manage own study sessions` | authenticated ALL | `auth.uid() = user_id` | `auth.uid() = user_id` and referenced track belongs to caller |
| `Users read own activity` | authenticated SELECT | `auth.uid() = user_id` | — |
| `Owners manage shares` | authenticated ALL | `auth.uid() = owner_id` | `auth.uid() = owner_id` and referenced track belongs to caller |

All predicates are from local SQL expressions. No claim is made that the live database has exactly these policies or grants.

## Function and public-access review

- Local ownership-sensitive RPCs (`save_track_payload`, `get_track_payload`, `delete_track`, progress setters, `create_track_share`, `copy_track`, session functions, and stats/list functions) are `SECURITY DEFINER`, set `search_path` to `pg_catalog, public`, and are granted to `authenticated` after revoking `PUBLIC`/`anon`.
- Local `get_public_share(text)` intentionally grants execute to `anon` and `authenticated`; it filters on a token and returns selected share-facing profile/track fields, not profile email or internal user IDs.
- `get_public_share` is a function-level public read path and should be checked live for the exact body and ACL before relying on the local definition.
- Live OpenAPI exposed `rls_auto_enable`, which has no local definition. Its body and execution grants are unknown. Do not invoke it; inspect its definition/ACL using authorized read-only catalog access.
- The `track_progress` view is locally `security_invoker=true` and granted to authenticated. A live zero-row request using the service key returned 403 `permission denied for view track_progress`; remote view privileges are not aligned with the local service-role table grants, or otherwise require catalog follow-up. The app does not use this view.

## Storage policy matrix (local source)

| Object / operation | Role | Predicate |
|---|---|---|
| Read `avatars` | anon, authenticated | `bucket_id = 'avatars'` (public bucket) |
| Insert | authenticated | `bucket_id = 'avatars'` and first folder equals `auth.uid()` |
| Update | authenticated | same folder condition in `USING` and `WITH CHECK` |
| Delete | authenticated | same folder condition |

Live bucket metadata confirmed one public `avatars` bucket with an 8 MiB limit and JPEG/PNG/WebP MIME allowlist. The policy expressions themselves were not queried remotely.

## Prioritized security findings

1. **High / unknown:** live-only `rls_auto_enable` RPC appears in the remote API catalog; definition and ACL unavailable. Review before any invocation or assuming it is harmless.
2. **High / verification gap:** production RLS policies, SECURITY DEFINER bodies, and grants could not be inspected. Local source is strong evidence for intended controls, not proof of deployment parity.
3. **Medium / integrity:** XP trigger awards again after a task/challenge is toggled from done to not-done and back to done. A user can inflate their own XP/activity history by repeating completion.
4. **Medium / privacy UX:** no individual share-revocation action was found; links are removed by deleting the associated track or owner. Public token access is intentional, so share lifecycle should be explicit.
5. **Medium / exposure by design:** avatar bucket is public. Only profile photos should be stored there; never place backups or private files in it.

The local `20261214000000_enforce_unique_requested_usernames.sql` migration updates the Auth trigger to reject explicitly requested reserved or duplicate usernames, while retaining fallback generation for missing/invalid names. `updateProfileAction` also rejects reserved names. Direct authenticated profile updates still rely on the table's syntax check and case-insensitive unique index, so the reserved-name list is not enforced by the database for that path. This does not grant administrative privileges but can create impersonation/confusion.
