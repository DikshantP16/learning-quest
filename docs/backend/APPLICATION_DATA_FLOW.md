# Application-to-backend data flow

## Feature mapping

| Workflow | UI / entry point | Backend operation | Database / external effect | Assessment |
|---|---|---|---|---|
| Registration | Auth form | `signUpAction` -> Supabase Auth | Server checks username availability; Auth user insert triggers `create_profile_for_new_user` -> `profiles`; optional admin avatar upload | Username duplicates are checked in the action and rejected by the local trigger migration; email uniqueness is delegated to Supabase Auth; live flow and migration status not tested |
| Username availability/sign-in | Auth form | `checkUsernameAction` / `signInAction` | Server-only admin reads `profiles`; Auth password login | Connected in source; no live account test |
| Logout/reset | Auth form | sign-out/reset/update Server Actions | Supabase Auth session | Connected in source; not tested live |
| Session persistence | `src/proxy.ts` and SSR client | `getClaims`, cookie refresh, `getUser` | Supabase Auth cookies | Implemented; live persistence not tested |
| Profile/theme | Dashboard modal/toggle | `updateProfileAction`, `updateThemeAction` | Owner update to `profiles` | Connected in source |
| Track create/edit | Dashboard | `saveTrackAction` -> `save_track_payload` -> `get_track_payload` | Tracks, modules, topics, questions, tasks/challenges and progress | Connected in source; RPC result not verified live |
| Track import | Dashboard JSON paste | `normalizeImportedTrack` -> `saveTrackAction` | New relational track via save RPC | Connected; IDs are regenerated; not a whole-account restore |
| Track export | Dashboard | Browser JSON download | No backend write | Per-track export only |
| Task completion | Dashboard action | `setTaskDoneAction` -> `set_task_done` | Task progress; XP trigger; activity event | Persisted by source path; XP can be repeated after uncomplete/recomplete |
| Challenge completion | Dashboard action | `setChallengeDoneAction` -> `set_challenge_done` | Challenge progress; XP trigger; activity event | Persisted by source path; not live-tested |
| Topic completion | No completion control found | No operation | `track_topics` stores only title/position | Not implemented |
| Question progress | No progress control/table found | No operation | Questions are content only | Not implemented |
| Study sessions | Server Actions exist | Start/end RPCs | `study_sessions`, end-session XP/activity | Backend path exists; no UI call site found |
| Rewards | Import/export JSON field | No database operation | `get_track_payload` returns `rewards: []` | Not connected to DB |
| Daily activity | No daily table found | Activity events and stats RPC | `activity_events`; `get_dashboard_stats` aggregates dates | No `activity_daily`; RPC result is discarded by page |
| Public share | Dashboard create; `/share/[token]` read | `create_track_share`; `get_public_share`; 5-second app polling | Share row plus current track/progress reads | Intended read-only live sharing; deployed RPC body unverified |
| AI generation | Prompt builder | Copies prompt for external model; JSON imported manually | Save RPC only after import | No AI provider/backend integration |
| Avatar | Signup/profile modal | Admin Storage upload or authenticated Storage upload | `avatars` bucket and `profiles.avatar_path` | Connected; no object CRUD test |
| Other file uploads | None found | None | No file table/bucket | Not implemented |
| Account deletion | No UI/action found | None | Auth/profile deletion not initiated by app | Not implemented |

## Authentication sequence

```mermaid
sequenceDiagram
  actor Learner
  participant UI as AuthForm
  participant Action as signUpAction or signInAction
  participant Auth as Supabase Auth
  participant Trigger as on_auth_user_created
  participant DB as public.profiles
  Learner->>UI: Submit signup or credentials
  UI->>Action: Server Action
  alt signup
    Action->>Auth: signUp(email, password, metadata)
    Auth->>Trigger: INSERT auth.users
    Trigger->>DB: create profile
  else username login
    Action->>DB: Admin lookup username to email
    Action->>Auth: signInWithPassword
  end
  Auth-->>Action: Session or verification result
  Action-->>UI: Redirect or confirmation message
```

The username lookup uses the server-only admin client. Signup does not expose whether an email already exists: Supabase Auth is the authority for email uniqueness, and the UI presents a privacy-preserving sign-in/reset suggestion. The local trigger migration rejects an explicitly requested duplicate username instead of silently assigning a different one; it has not been applied or verified remotely. No password/account test was performed.

## Track creation and edit sequence

```mermaid
sequenceDiagram
  actor Learner
  participant UI as Dashboard
  participant Action as saveTrackAction
  participant RPC as save_track_payload
  participant DB as Track/content/progress tables
  participant Read as get_track_payload
  Learner->>UI: Create/edit/import validated track
  UI->>Action: Track JSON
  Action->>Action: trackSchema.safeParse
  Action->>RPC: Authenticated RPC with p_track
  RPC->>DB: Upsert hierarchy/progress; delete omitted children
  RPC-->>Action: track UUID
  Action->>Read: Fetch canonical saved payload
  Read-->>Action: Track JSON
  Action-->>UI: Replace local track state
```

The RPC is one database transaction per call; no multi-request transaction is assumed.

## Topic completion (not implemented)

```mermaid
sequenceDiagram
  actor Learner
  participant UI as Dashboard
  participant DB as public.track_topics
  Learner->>UI: View topic text
  Note over UI: No topic-completion control or action call was found
  Note over DB: Topic rows contain title and position only
  UI-->>Learner: No persisted completion state is available
```

## Learning-session sequence (backend only; current UI caller absent)

```mermaid
sequenceDiagram
  actor Caller as Potential UI caller
  participant Action as start/endStudySessionAction
  participant RPC as start_study_session / end_study_session
  participant DB as study_sessions
  participant Profile as profiles and activity_events
  Note over Caller: No call site in the current UI was found
  Caller->>Action: Start with owned track/module
  Action->>RPC: Authenticated start RPC
  RPC->>DB: Insert session
  Caller->>Action: End session ID
  Action->>RPC: Authenticated end RPC
  RPC->>DB: Set ended_at and duration_seconds
  RPC->>Profile: Add 50 XP and activity event
```

## Progress and XP flow

```mermaid
flowchart TD
  A[Task or challenge marked done] --> B[Progress RPC verifies track ownership]
  B --> C[Upsert progress row]
  C --> D{AFTER INSERT OR UPDATE trigger}
  D -->|transition to done| E[award_progress_xp]
  E --> F[Increment profiles.xp]
  E --> G[Insert activity_events row]
  D -->|done unchanged or false| H[No XP event]
  I[Later mark false then true] --> E
```

Task completion awards 10 XP, challenge completion 25 XP, and ending a study session awards 50 XP irrespective of duration. The rewards array is not a rewards ledger. Repeated false-to-true transitions currently award again.

## Public share access flow

```mermaid
sequenceDiagram
  actor Visitor
  participant Page as /share/[token]
  participant RPC as get_public_share
  participant DB as track_shares + live track/progress rows
  participant Client as SharedProgress
  participant Route as /api/share/[token]
  Visitor->>Page: Open token URL without authentication
  Page->>RPC: Initial public RPC read
  RPC->>DB: Resolve token; assemble public fields
  DB-->>Page: Public share payload
  Page->>Client: Render graph and progress
  loop Every 5 seconds while visible
    Client->>Route: GET with no-store
    Route->>RPC: Refresh public share
    RPC->>DB: Read current progress
    DB-->>Client: Updated payload
  end
```

This is polling, not a realtime subscription. The graph summary currently counts module tasks but not challenges, while the dashboard's share-list percentage includes challenges; displayed totals can therefore differ. No share-write UI is present for visitors. The latest local RPC body is not verified live.

## Avatar upload flow

```mermaid
sequenceDiagram
  actor Learner
  participant UI as Signup or profile UI
  participant Action as Server Action
  participant Storage as avatars bucket
  participant DB as profiles
  Learner->>UI: Select/crop supported image
  UI->>Action: File and authenticated identity
  Action->>Action: Validate declared MIME and size
  Action->>Storage: Upload under user UUID folder
  Storage-->>Action: Object path
  Action->>DB: Update avatar_path
  Action-->>UI: Public URL or explicit error
```

## Import/export flow

```mermaid
sequenceDiagram
  actor Learner
  participant UI as Dashboard
  participant Validator as normalizeImportedTrack
  participant Action as saveTrackAction
  participant RPC as save_track_payload
  participant Browser as Browser download
  Learner->>UI: Paste a JSON track
  UI->>Validator: Parse and validate supported format
  Validator-->>UI: Normalized track with new IDs
  UI->>Action: Save track
  Action->>RPC: Persist relational content
  Learner->>UI: Export selected track
  UI->>Browser: Download JSON
  Note over UI,Browser: No full-account backup, Storage backup, or restore workflow was found
```

Track imports preserve nested content structure through the save RPC, but generate new identifiers and do not restore profile, sessions, events, or share links. Rewards may be present in JSON but are not persisted by the database payload functions.

## Application-to-database dependency

```mermaid
flowchart LR
  AuthForm --> AuthActions[Auth Server Actions]
  AuthActions --> SupabaseAuth[Supabase Auth]
  SupabaseAuth --> ProfileTrigger[create_profile_for_new_user]
  ProfileTrigger --> Profiles
  Dashboard --> TrackActions[save/delete/progress actions]
  TrackActions --> SaveRPC[save_track_payload]
  TrackActions --> ProgressRPC[set_task_done / set_challenge_done]
  SaveRPC --> Tracks
  SaveRPC --> Content[modules/topics/questions/tasks/challenges]
  ProgressRPC --> Progress[task/challenge progress]
  Progress --> XpTrigger[award_progress_xp]
  XpTrigger --> Profiles
  XpTrigger --> Activity[activity_events]
  Page[HomePage] --> ListRPC[list_user_tracks]
  Page --> StatsRPC[get_dashboard_stats]
  SharePage[Public share page] --> ShareRPC[get_public_share]
  ShareRPC --> ShareTables[shares + live track/progress]
  AvatarAction --> Storage[avatars]
  SessionActions --> SessionRPC[start/end_study_session]
  SessionRPC --> StudySessions[study_sessions]
```
