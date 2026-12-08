# Database relationships

## Evidence

The relationship map below is derived from local foreign-key declarations. It is complete for the checked-in application schema, but remote constraints could not be queried; live relationship parity is **unverified**. No orphan scan or user-row query was performed.

## Entity relationship diagram

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : extends
  AUTH_USERS ||--o{ TRACKS : owns
  TRACKS o|--o{ TRACKS : copied_from
  TRACKS ||--o{ TRACK_MODULES : contains
  TRACK_MODULES ||--o{ TRACK_TOPICS : contains
  TRACK_MODULES ||--o{ TRACK_QUESTIONS : contains
  TRACK_MODULES ||--o{ TRACK_TASKS : contains
  TRACKS ||--o{ TRACK_CHALLENGES : contains
  AUTH_USERS ||--o{ TRACK_TASK_PROGRESS : completes
  TRACK_TASKS ||--o{ TRACK_TASK_PROGRESS : has_progress
  AUTH_USERS ||--o{ TRACK_CHALLENGE_PROGRESS : completes
  TRACK_CHALLENGES ||--o{ TRACK_CHALLENGE_PROGRESS : has_progress
  AUTH_USERS ||--o{ STUDY_SESSIONS : starts
  TRACKS o|--o{ STUDY_SESSIONS : context
  TRACK_MODULES o|--o{ STUDY_SESSIONS : context
  AUTH_USERS ||--o{ ACTIVITY_EVENTS : generates
  TRACKS o|--o{ ACTIVITY_EVENTS : context
  AUTH_USERS ||--o{ TRACK_SHARES : owns
  TRACKS ||--o{ TRACK_SHARES : shared_by_token
```

`AUTH_USERS` represents Supabase-managed `auth.users`. The `TRACKS` self-reference is the nullable `source_track_id` lineage. Progress tables are junction tables with composite primary keys.

## Foreign-key reference

| Parent | Parent column | Child | Child column | Cardinality / nullability | On delete |
|---|---|---|---|---|---|
| `auth.users` | `id` | `profiles` | `id` | One Auth user to zero or one profile (the signup trigger normally creates one) | CASCADE |
| `auth.users` | `id` | `tracks` | `owner_id` | One user to many tracks; required | CASCADE |
| `tracks` | `id` | `tracks` | `source_track_id` | Optional source track to many copies | SET NULL |
| `tracks` | `id` | `track_modules` | `track_id` | One track to many modules; required | CASCADE |
| `track_modules` | `id` | `track_topics` | `module_id` | One module to many topics; required | CASCADE |
| `track_modules` | `id` | `track_questions` | `module_id` | One module to many questions; required | CASCADE |
| `track_modules` | `id` | `track_tasks` | `module_id` | One module to many tasks; required | CASCADE |
| `tracks` | `id` | `track_challenges` | `track_id` | One track to many challenges; required | CASCADE |
| `auth.users` | `id` | `track_task_progress` | `user_id` | One user to many progress rows; required | CASCADE |
| `track_tasks` | `id` | `track_task_progress` | `task_id` | One task to many users' progress rows; required | CASCADE |
| `auth.users` | `id` | `track_challenge_progress` | `user_id` | One user to many progress rows; required | CASCADE |
| `track_challenges` | `id` | `track_challenge_progress` | `challenge_id` | One challenge to many users' progress rows; required | CASCADE |
| `auth.users` | `id` | `study_sessions` | `user_id` | One user to many sessions; required | CASCADE |
| `tracks` | `id` | `study_sessions` | `track_id` | One track to many sessions; nullable | SET NULL |
| `track_modules` | `id` | `study_sessions` | `module_id` | One module to many sessions; nullable | SET NULL |
| `auth.users` | `id` | `activity_events` | `user_id` | One user to many events; required | CASCADE |
| `tracks` | `id` | `activity_events` | `track_id` | One track to many events; nullable | SET NULL |
| `auth.users` | `id` | `track_shares` | `owner_id` | One user to many shares; required | CASCADE |
| `tracks` | `id` | `track_shares` | `track_id` | One track to many shares; required | CASCADE |

## Important non-FK relationships

- A user's task/challenge progress is constrained by a composite primary key and RLS ownership checks; the progress table does not directly reference the owner of the associated track.
- `activity_events.metadata` is JSONB and stores task/challenge/session identifiers without foreign keys. These IDs are descriptive event metadata, not enforced relationships.
- `track_shares.snapshot` is JSONB. Current token-based reads join live rows; old query-string shares are encoded snapshots outside the relational schema.
- `track_progress` is a view, not a table or FK target.
- Topics, questions, rewards, and daily activity have no completion/ownership join table in the local schema.

## Integrity and delete behavior

- Deleting an Auth user cascades through profile, owned tracks, progress, sessions, activity, and shares. Exact remote Auth deletion behavior was not tested.
- Deleting a track cascades modules, topics, questions, tasks, challenges, progress, and shares. A copied track's `source_track_id` is set to null when its source is deleted.
- Deleting a track or module sets matching study-session context to null; deleting a track sets event context to null. The historical session/event rows remain.
- Deleting a task/challenge cascades associated progress rows. The local schema does not record an audit row for content deletion.
- `study_sessions.track_id` and `module_id` have independent FKs; no constraint ties a module to the same track recorded in the session. The local `start_study_session` RPC checks that both are owned by the caller but does not check that they are the same track/module pair.
- Position uniqueness prevents duplicate positions within one parent for modules, topics, questions, tasks, and challenges.
- Local DDL has no explicit index on several FK columns used in lookups/deletes (notably `tracks.owner_id`, `track_shares.track_id`, and nullable session context). Other FK columns are covered by unique indexes or composite progress keys. Review query plans before adding indexes.

## Orphan verification

No live data query was run, so there is no verified orphan count. The declared local FKs prevent dangling references when constraints are active, but the live constraint state is unknown.
