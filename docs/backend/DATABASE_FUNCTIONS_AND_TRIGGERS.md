# Database functions, triggers, and views

## Evidence boundary

The function and trigger definitions below describe the latest checked-in local migrations. Remote OpenAPI confirmed 12 local RPC paths but cannot expose bodies, volatility, `SECURITY DEFINER`, search paths, ACLs, or triggers. It also exposed one additional RPC path, `rls_auto_enable`, with no local definition. No RPC was invoked during the audit.

All local `SECURITY DEFINER` functions use `SET search_path = pg_catalog, public`, except the non-privileged `set_updated_at` trigger function, which uses the same path. Functions with no explicit volatility are PostgreSQL `VOLATILE`.

## Local function inventory

| Function | Parameters -> return | Mode / volatility | Tables read | Tables written / effects | Application caller |
|---|---|---|---|---|---|
| `set_updated_at()` | `()` -> trigger | PL/pgSQL trigger; VOLATILE; invoker | None | Sets `NEW.updated_at` | Triggers on profile, track, module updates |
| `create_profile_for_new_user()` | `()` -> trigger | PL/pgSQL trigger; VOLATILE; SECURITY DEFINER | `public.profiles` for username candidate checks; `NEW` Auth row | Inserts profile after signup | `on_auth_user_created` trigger; no direct app call |
| `award_progress_xp()` | `()` -> trigger | PL/pgSQL trigger; VOLATILE; SECURITY DEFINER | Task/module or challenge/track, old/new progress | Increments profile XP; inserts activity event | Task/challenge progress triggers |
| `get_track_payload(p_track_id uuid)` | `uuid` -> `jsonb` | SQL; STABLE; SECURITY DEFINER | Track, modules, topics, questions, tasks, challenges, progress | None | `saveTrackAction`; nested by `list_user_tracks` and `copy_track` |
| `save_track_payload(p_track jsonb)` | `jsonb` -> `uuid` | PL/pgSQL; VOLATILE; SECURITY DEFINER | Existing owner content/progress | Upserts track hierarchy/progress and deletes omitted content | `saveTrackAction` |
| `delete_track(p_track_id uuid)` | `uuid` -> `boolean` | PL/pgSQL; VOLATILE; SECURITY DEFINER | Owner-scoped track | Deletes track; FKs cascade/set-null | `deleteTrackAction` |
| `set_task_done(p_task_id uuid, p_done boolean)` | `uuid, boolean` -> `boolean` | PL/pgSQL; VOLATILE; SECURITY DEFINER | Task/module/track ownership | Upserts task progress; invokes XP trigger | `setTaskDoneAction` |
| `set_challenge_done(p_challenge_id uuid, p_done boolean)` | `uuid, boolean` -> `boolean` | PL/pgSQL; VOLATILE; SECURITY DEFINER | Challenge/track ownership | Upserts challenge progress; invokes XP trigger | `setChallengeDoneAction` |
| `create_track_share(p_track_id uuid)` | `uuid` -> `text` | PL/pgSQL; VOLATILE; SECURITY DEFINER | Track, profile, modules/content/progress | Inserts `track_shares` token and initial snapshot | `createShareAction` |
| `get_public_share(p_token text)` | `text` -> `jsonb` | SQL; STABLE; SECURITY DEFINER | Share, track, profile, modules/content/progress | None in latest local definition | `/share/[token]` page and `/api/share/[token]` |
| `copy_track(p_track_id uuid)` | `uuid` -> `uuid` | PL/pgSQL; VOLATILE; SECURITY DEFINER | Source via `get_track_payload` | Calls save function; sets `source_track_id` | No current application call site found |
| `start_study_session(p_track_id uuid, p_module_id uuid default null)` | `uuid, uuid` -> `uuid` | PL/pgSQL; VOLATILE; SECURITY DEFINER | Track/module ownership | Inserts `study_sessions` row | `startStudySessionAction`; no UI call site found |
| `end_study_session(p_session_id uuid)` | `uuid` -> `boolean` | PL/pgSQL; VOLATILE; SECURITY DEFINER | Owned session | Sets end/duration; adds 50 XP and activity event | `endStudySessionAction`; no UI call site found |
| `get_dashboard_stats()` | `()` -> `jsonb` | SQL; STABLE; SECURITY DEFINER | Profile, tracks/modules/tasks/challenges/progress/activity | None | `src/app/page.tsx`; returned data is discarded |
| `list_user_tracks()` | `()` -> `jsonb` | SQL; STABLE; SECURITY DEFINER | Owner tracks; calls `get_track_payload` | None | `src/app/page.tsx` |

### Function privileges (local SQL)

- `get_public_share(text)` revokes from `PUBLIC` and `anon`, then grants execute to `anon` and `authenticated` (the explicit `anon` grant enables token-based public access).
- The other 11 RPCs revoke from `PUBLIC` and `anon`, then grant execute to `authenticated`.
- Trigger-only functions are not intended as client RPCs.
- `20261208000000_server_role_access.sql` grants all privileges on the 12 tables to `service_role`; it does not define function ACLs.
- Remote function grants are unknown. OpenAPI's service-role function listing is not evidence that anonymous users can execute every listed function.

## Trigger inventory (6 local triggers)

| Trigger | Table / event | Effect |
|---|---|---|
| `profiles_set_updated_at` | `profiles`, BEFORE UPDATE | Refreshes `updated_at` |
| `tracks_set_updated_at` | `tracks`, BEFORE UPDATE | Refreshes `updated_at` |
| `track_modules_set_updated_at` | `track_modules`, BEFORE UPDATE | Refreshes `updated_at` |
| `on_auth_user_created` | `auth.users`, AFTER INSERT | Creates profile through `create_profile_for_new_user` |
| `task_progress_award_xp` | `track_task_progress`, AFTER INSERT OR UPDATE | Calls `award_progress_xp` |
| `challenge_progress_award_xp` | `track_challenge_progress`, AFTER INSERT OR UPDATE | Calls `award_progress_xp` |

The XP trigger skips unchanged updates, false completions, and false initial inserts. A transition back to `done=true` after an earlier false state creates another event and XP award. A new track imported with completed steps (or copied through the authenticated `copy_track` RPC) also inserts completed progress and can award XP again. It does not award a negative delta on uncompletion.

## View inventory

### `public.track_progress`

- Created in `20261207000000_backend_stability.sql`; local definition is `security_invoker=true` and SELECT is granted to `authenticated`.
- Joins tracks to modules, tasks/task progress, and challenges/challenge progress; groups by owner and track; returns module/task/challenge totals and completed counts.
- `COUNT(DISTINCT ...)` prevents multiplication from the task × challenge join, but the join can create a large intermediate row set as tracks grow.
- The view is not referenced by the application.
- A live zero-row request using the service key returned 403 `permission denied for view track_progress`. The remote grant state needs catalog confirmation.

No materialized views were found locally.

## Previously suggested names checked

`finish_session`, `set_topic_completed`, `v_module_progress`, and `v_reward_status` were not found in local migrations or application call sites. The implemented session RPC is `end_study_session`; there is no topic-completion RPC. The exposed live RPC/view inventory did not list the suggested names.

## Business behavior and risks

- `save_track_payload` is a single database function call and replaces omitted nested content. Application Zod validation caps the payload, but those array-count caps are not repeated in SQL.
- `get_track_payload` returns empty `rewards` and `shares`; there are no database reward records.
- `get_dashboard_stats` computes XP, level, activity streak, and content totals, but its result is not used by the dashboard.
- `end_study_session` awards 50 XP per successful session end regardless of duration; a caller can start and immediately end a session through the RPCs. Session UI wiring is absent.
- `start_study_session` verifies that the selected track and optional module are each owned by the caller, but does not verify that the module belongs to the selected track. It can therefore store a mismatched track/module pair.
- Local `get_public_share` uses the share token to select a live track and its current progress. Older JSON/query-string share links are snapshots.
- Actual live bodies/ACLs and exact deployment of the last share migration remain unknown.

## Dependency map

| Function | Reads -> writes | Trigger / view impact |
|---|---|---|
| `save_track_payload` | Track/content/progress reads -> tracks, modules, topics, questions, tasks, challenges, both progress tables | Task/challenge inserts or updates may invoke XP triggers; module/track updates invoke timestamp triggers |
| `set_task_done` | Tasks/modules/tracks -> task progress, profile XP, activity event | Invokes task XP trigger |
| `set_challenge_done` | Challenges/tracks -> challenge progress, profile XP, activity event | Invokes challenge XP trigger |
| `create_track_share` | Profile/track/content/progress -> track share | None |
| `get_public_share` | Track share/track/profile/content/progress -> none | None |
| `copy_track` | Track payload -> save function + source-track update | May invoke progress/timestamp triggers |
| `start_study_session` | Track/module -> study session | None |
| `end_study_session` | Study session -> session/profile/activity | None |
| `get_dashboard_stats` | Profile/content/progress/activity -> none | None |
| `list_user_tracks` | Tracks -> nested `get_track_payload` calls | None |

## Live-only function

The remote API catalog contains `/rpc/rls_auto_enable`, absent from checked-in migrations and source. Its signature details, body, ACL, and effects are unknown. It was not called. Obtain read-only SQL catalog access and inspect definition and execute grants before treating this endpoint as safe.
