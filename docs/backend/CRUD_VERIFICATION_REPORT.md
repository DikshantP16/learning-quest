# CRUD verification report

## Summary

No authenticated application CRUD test was run. There is no verified staging environment or test account, and the task forbids production writes without explicit approval. No real user rows or Storage objects were read. No migrations or mutations were performed.

The live Supabase project was reachable for read-only API metadata and limited zero-row permission checks. These are connectivity/authorization checks, not CRUD verification.

## Access evidence

| Request | Identity | Result | Interpretation |
|---|---|---|---|
| Supabase REST OpenAPI `/rest/v1/` | Server-side key | HTTP 200 | API metadata accessible |
| `profiles?select=id&limit=0` | Server-side key | HTTP 200 | Table endpoint accepts server key; zero rows requested |
| `profiles?select=id&limit=0` | Publishable key, no user session | HTTP 401, `permission denied for table profiles` | Anonymous direct table access is blocked; no row returned |
| `track_progress?select=track_id&limit=0` | Server-side key | HTTP 403, `permission denied for view track_progress` | Live view permission needs catalog follow-up; no row returned |
| Storage bucket metadata | Server-side key | HTTP 200 | Bucket settings accessible; no objects were listed |
| Auth health | Public endpoint | HTTP 200 | Service health only; not a signup/login test |

## Operation matrix

`NOT TESTED` means no operation was attempted against a real or isolated application record. Source-code evidence below is not a successful live test.

| Table / feature | Operation | Identity / role | Test input | Expected | Actual | RLS / status |
|---|---|---|---|---|---|---|
| `profiles` | SELECT, zero-row | Publishable / anonymous | `limit=0` | Denied direct access | HTTP 401 permission denied | Anonymous access blocked; **verified response only** |
| `profiles` | SELECT, zero-row | Server key | `limit=0` | Authorized query | HTTP 200 | Server-key reachability verified; no row read |
| `track_progress` | SELECT, zero-row | Server key | `limit=0` | Depends on live grants | HTTP 403 permission denied | **Verified permission failure**, definition/grant unknown |
| All tables | CREATE | — | No synthetic record | No production writes | Not attempted | **NOT TESTED** |
| All tables | UPDATE | — | No synthetic record | No production writes | Not attempted | **NOT TESTED** |
| All tables | DELETE | — | No synthetic record | No production writes | Not attempted | **NOT TESTED** |
| Auth | Signup/login/logout/reset | — | No test account | No production account changes | Not attempted | **NOT TESTED** |
| Storage `avatars` | Upload/update/delete | — | No synthetic object | No production object changes | Not attempted | **NOT TESTED** |
| RPCs | Business reads/writes | — | No function invoked | Avoid unknown live function bodies | Not attempted | **NOT TESTED** |

## Source-code-only operation evidence

- Track create/update/import calls `save_track_payload` after `trackSchema` validation; the SQL function replaces nested content in one database call.
- Track deletion calls `delete_track`.
- Task and challenge progress call `set_task_done` / `set_challenge_done`.
- Profile/theme updates issue authenticated updates to the current user's row.
- Avatar actions upload through Storage API and update the user's profile path.
- Share creation calls `create_track_share`; token-based reading uses `get_public_share`.
- Session actions call `start_study_session` / `end_study_session`, but no UI caller was found.

These code paths are not evidence that the remote functions, grants, or policies work as intended.

## Safe staging plan

1. Provision an isolated Supabase project or obtain a dedicated staging project with no real user data; verify the project reference independently.
2. Apply reviewed local migrations only to staging. Confirm migration history and object definitions first.
3. Create a dedicated test identity through the normal application signup flow; use clearly synthetic identifiers.
4. Test unauthenticated access, owner reads/writes, and cross-owner denial using two test users. Keep tests scoped to their own UUIDs.
5. Test RPC validation, defaults, FK failures, duplicate positions, XP behavior, share reads, and storage folder rules.
6. Clean up only the explicit test user's rows and objects using supported app/API operations; retain test evidence without personal data.
7. Do not copy this plan into production execution without separate approval and an independently verified cleanup path.

## Access required to finish verification

An authorized read-only SQL/catalog method is needed for constraints, RLS, triggers, ACLs, and migration history. An isolated staging project plus dedicated test users is needed for authenticated CRUD. Do not send secrets in chat; configure credentials through an approved local secret manager/environment.
