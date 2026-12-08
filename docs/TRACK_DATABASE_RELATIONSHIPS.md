# Track Database Relationships

The existing normalized schema stores tracks and learning structure in PostgreSQL tables:

- `tracks`: owner, title, subtitle, description, rewards, learning metadata
- `track_modules`: track relationship, title, description, position
- `track_topics`: module relationship, title, rich topic metadata, position
- `track_questions`: module relationship and review prompts
- `track_tasks`: module relationship, title, position
- `track_challenges`: track relationship, title, type, position
- `track_task_progress`: per-user task completion
- `track_challenge_progress`: per-user challenge completion
- `track_import_operations`: operation ID and resulting track for idempotent imports

`track_modules.track_id` and `track_topics.module_id` use cascading foreign keys. User ownership is enforced with `tracks.owner_id`.

## RPCs

- `save_track_payload(jsonb)`: transactional existing track create/update
- `get_track_payload(uuid)`: ownership-checked complete payload
- `list_user_tracks()`: owned track list
- `import_learningquest_payload(jsonb, text)`: transactional canonical import and retry deduplication
- `delete_track(uuid)`, `set_task_done(uuid, boolean)`, `set_challenge_done(uuid, boolean)`

The import RPC derives the user from `auth.uid()` and is granted only to `authenticated`.

These RPCs describe the repository migrations, not necessarily the currently deployed database. During live QA, the linked project had migration history recorded only through `20261208000000`; `import_learningquest_payload` was not present in the PostgREST schema cache. Review and apply the pending migrations before relying on import.

## RLS

Track and nested learning tables use owner-based policies. Progress rows belong to the authenticated user. The import operations table is owner-readable. Service-role credentials are never used in browser code.
