# Track Import and Export Architecture

Learning Quest uses one canonical track document format: `.learningquest` JSON with `format: "learningquest"` and `schemaVersion: "1.0.0"`.

## Creation workflow

Create Track presents independent choices:

1. Generate a Track Prompt - deterministic template generation for an external LLM.
2. Import a Track - standard file upload or advanced pasted JSON.
3. Start blank - the existing track form.

The application never calls an AI provider or fabricates AI output.

## Validation

File and pasted-JSON inputs use the same Zod schema in `src/lib/track-schema.ts`. Validation checks format, version, required metadata, module/topic counts, IDs, ordering, types, lengths, and resource URLs.

The limits are centralized in `LEARNINGQUEST_LIMITS`: 700 KB, 49 modules, and 25 topics per module.

Legacy `.learningtrack`, `trackwell-progress`, and basic JSON inputs remain accepted and converted into the canonical format for backward compatibility.

## Import

Validated canonical documents enter `importLearningQuestAction`, which calls `public.import_learningquest_payload` with an operation ID. The operation ID makes retries return the existing created track instead of creating another. Module-level `tasks` become initially incomplete dashboard steps. For legacy canonical files with no tasks, import derives steps from topic exercises or topic titles.

The RPC derives ownership from `auth.uid()` and creates the track, modules, topics, rewards, and rich topic metadata in one PostgreSQL transaction. Any constraint or RPC failure rolls back the import.

## Export

Export converts the authenticated user's normalized track payload through `learningQuestFromTrack` and downloads it as `${safe-title}.learningquest`. Checkable tasks round-trip with the track; PostgreSQL timestamps are normalized to canonical UTC ISO strings.

## Edit mode

Normal dashboard mode hides editing and deletion controls. Edit Mode reveals track, module, topic/step, challenge, and destructive action controls.

## Security

Imports are authenticated and RLS-protected. The RPC must be granted only to `authenticated`; the browser never supplies ownership or service-role credentials.

Task completion is persisted through the authenticated `set_task_done` RPC. Public share pages call `get_public_share` and refresh every five seconds, so completed steps and progress update while the share is open.

## Deployment status

The local source expects `public.import_learningquest_payload(jsonb, text)`. The initial production deployment exposed two integration bugs: the PL/pgSQL topic loop referenced `v_topic.value` instead of its JSONB value, and nullable/offset timestamps from Postgres were rejected by canonical export validation. The import SQL correction is deployed as `20261218000000_fix_learningquest_import_topic_loop.sql`; the nullable metadata and timestamp normalization are covered by unit tests.
