# Database schema reference

## Evidence labels

- **Local definition:** schema details below are derived from migrations through `20261214000000_enforce_unique_requested_usernames.sql`.
- **Live API metadata:** service-key PostgREST OpenAPI exposed the same 12 table names and column names/types, plus `track_progress`. OpenAPI did not reveal constraints, nullability, defaults, indexes, or RLS policies. Direct SQL catalog inspection was unavailable.
- **Not verified live:** do not treat local constraints or RLS descriptions as proof of the deployed catalog.

All application tables are in `public`. Types below are PostgreSQL types. `auth.users` and `storage.objects` are Supabase-managed and are not included in the 12-table application count.

## Tables

### `profiles`

Purpose: application profile keyed one-to-one to an Auth user.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | Primary key; FK `auth.users(id) ON DELETE CASCADE` |
| `email` | text | No | None |
| `username` | text | No | Check: 3–24 ASCII letters, digits, underscore |
| `display_name` | text | No | Check: 1–80 characters |
| `avatar_path` | text | Yes | None |
| `theme` | text | No | `'dark'`; check in `light`, `dark` |
| `xp` | integer | No | `0`; check `xp >= 0` |
| `created_at` | timestamptz | No | `now()` |
| `updated_at` | timestamptz | No | `now()`; update trigger |

Indexes: primary key on `id`; unique expression index `profiles_username_ci_unique` on `lower(username)`. RLS/policy and application usage are in [RLS_SECURITY_MATRIX.md](./RLS_SECURITY_MATRIX.md) and [APPLICATION_DATA_FLOW.md](./APPLICATION_DATA_FLOW.md).

### `tracks`

Purpose: owner-scoped learning track metadata.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | `gen_random_uuid()`; primary key |
| `owner_id` | uuid | No | FK `auth.users(id) ON DELETE CASCADE` |
| `source_track_id` | uuid | Yes | Self-FK `tracks(id) ON DELETE SET NULL` |
| `title` | text | No | Check: 1–80 characters |
| `subtitle` | text | No | `''`; check length <= 140 |
| `description` | text | No | `''`; check length <= 180 |
| `created_at` | timestamptz | No | `now()` |
| `updated_at` | timestamptz | No | `now()`; update trigger |

Indexes: primary key on `id`; no explicit owner/source index in local DDL. Application uses `list_user_tracks`, `save_track_payload`, and `delete_track`.

### `track_modules`

Purpose: ordered modules belonging to a track.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | `gen_random_uuid()`; primary key |
| `track_id` | uuid | No | FK `tracks(id) ON DELETE CASCADE` |
| `title` | text | No | Check: 1–160 characters |
| `position` | integer | No | `0`; check >= 0 |
| `created_at` | timestamptz | No | `now()` |
| `updated_at` | timestamptz | No | `now()`; update trigger |

Unique `(track_id, position)`. Explicit `track_modules_track_position_idx` duplicates this unique index's leading columns.

### `track_topics`

Purpose: ordered topic text for a module; topic completion is not stored.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | `gen_random_uuid()`; primary key |
| `module_id` | uuid | No | FK `track_modules(id) ON DELETE CASCADE` |
| `title` | text | No | Check: 1–500 characters |
| `position` | integer | No | `0`; check >= 0 |

Unique `(module_id, position)`. No `done` or completion timestamp.

### `track_questions`

Purpose: ordered question text for a module; answer/question progress is not stored.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | `gen_random_uuid()`; primary key |
| `module_id` | uuid | No | FK `track_modules(id) ON DELETE CASCADE` |
| `title` | text | No | Check: 1–1,000 characters |
| `position` | integer | No | `0`; check >= 0 |

Unique `(module_id, position)`. No progress table or completion column.

### `track_tasks`

Purpose: ordered actionable steps for a module.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | `gen_random_uuid()`; primary key |
| `module_id` | uuid | No | FK `track_modules(id) ON DELETE CASCADE` |
| `title` | text | No | Check: 1–300 characters |
| `position` | integer | No | `0`; check >= 0 |
| `created_at` | timestamptz | No | `now()` |

Unique `(module_id, position)`. Explicit `track_tasks_module_position_idx` duplicates this unique index's leading columns. Completion lives in `track_task_progress`.

### `track_challenges`

Purpose: ordered track-level coding or hands-on challenges.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | `gen_random_uuid()`; primary key |
| `track_id` | uuid | No | FK `tracks(id) ON DELETE CASCADE` |
| `title` | text | No | Check: 1–300 characters |
| `type` | text | No | `'Challenge'`; check length <= 80 |
| `position` | integer | No | `0`; check >= 0 |
| `created_at` | timestamptz | No | `now()` |

Unique `(track_id, position)`. Explicit `track_challenges_track_position_idx` duplicates this unique index's leading columns. Completion lives in `track_challenge_progress`.

### `track_task_progress`

Purpose: a user's completion state for a task.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `user_id` | uuid | No | FK `auth.users(id) ON DELETE CASCADE`; composite PK |
| `task_id` | uuid | No | FK `track_tasks(id) ON DELETE CASCADE`; composite PK |
| `done` | boolean | No | `false` |
| `done_at` | timestamptz | Yes | None |
| `updated_at` | timestamptz | No | `now()` |

Primary key `(user_id, task_id)`. Additional index `(user_id, done)`.

### `track_challenge_progress`

Purpose: a user's completion state for a challenge.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `user_id` | uuid | No | FK `auth.users(id) ON DELETE CASCADE`; composite PK |
| `challenge_id` | uuid | No | FK `track_challenges(id) ON DELETE CASCADE`; composite PK |
| `done` | boolean | No | `false` |
| `done_at` | timestamptz | Yes | None |
| `updated_at` | timestamptz | No | `now()` |

Primary key `(user_id, challenge_id)`. Additional index `(user_id, done)`.

### `study_sessions`

Purpose: start/end records for a user's study session.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | `gen_random_uuid()`; primary key |
| `user_id` | uuid | No | FK `auth.users(id) ON DELETE CASCADE` |
| `track_id` | uuid | Yes | FK `tracks(id) ON DELETE SET NULL` |
| `module_id` | uuid | Yes | FK `track_modules(id) ON DELETE SET NULL` |
| `started_at` | timestamptz | No | `now()` |
| `ended_at` | timestamptz | Yes | None |
| `duration_seconds` | integer | Yes | Check null or >= 0 |
| `created_at` | timestamptz | No | `now()` |

Index `(user_id, started_at DESC)`. Application actions/RPCs exist, but no current UI caller was found.

### `activity_events`

Purpose: append-only XP/activity events used by dashboard aggregation.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | `gen_random_uuid()`; primary key |
| `user_id` | uuid | No | FK `auth.users(id) ON DELETE CASCADE` |
| `track_id` | uuid | Yes | FK `tracks(id) ON DELETE SET NULL` |
| `kind` | text | No | Check in `task_completed`, `challenge_completed`, `study_session` |
| `xp_delta` | integer | No | Check >= 0 |
| `metadata` | jsonb | No | `'{}'::jsonb` |
| `created_at` | timestamptz | No | `now()` |

Index `(user_id, created_at DESC)`. Authenticated users have read-only policy access; local functions insert events.

### `track_shares`

Purpose: owner-created token links to shared track progress.

| Column | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | uuid | No | `gen_random_uuid()`; primary key |
| `owner_id` | uuid | No | FK `auth.users(id) ON DELETE CASCADE` |
| `track_id` | uuid | No | FK `tracks(id) ON DELETE CASCADE` |
| `token` | text | No | Unique; latest local default generates a 12-character URL-safe token |
| `snapshot` | jsonb | No | Check JSON value is an object |
| `created_at` | timestamptz | No | `now()` |

Unique `token`; index `(owner_id, created_at DESC)`. The current `get_public_share` migration reads live track/progress rows and uses the stored snapshot's creation timestamp; legacy links remain separate encoded snapshots.

## Local object totals and indexes

- 12 application tables; all are marked RLS-enabled in the base migration.
- 1 view: `public.track_progress`.
- 15 unique local function names, including three trigger functions; 6 triggers.
- 9 explicit `CREATE INDEX` statements, plus primary-key and unique-constraint indexes.
- Three explicit indexes duplicate unique indexes: module `(track_id, position)`, task `(module_id, position)`, and challenge `(track_id, position)`.
- No application enums, materialized views, partitions, or application sequences were found in local migrations. `pgcrypto` is enabled in the `extensions` schema for UUID/random-byte generation.

## Live API object inventory (not a SQL catalog inventory)

Live PostgREST metadata exposed the same names as the 12 local tables, the `track_progress` view, and 13 RPC paths. The `rls_auto_enable` RPC path was not found in local migrations. API metadata cannot establish actual nullability, defaults, constraints, indexes, or whether local migrations were applied.

## Previously suggested names checked

- `profiles` exists.
- `modules` is named `track_modules`; `challenge_progress` is named `track_challenge_progress`.
- `activity_daily`, `ai_generation_requests`, `question_progress`, and a `rewards` table are not present in the local schema. The live exposed table inventory also does not list them.
- `track_progress` is a view, not a table.
