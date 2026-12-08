# Track Import and Export QA

## Automated coverage

- Canonical format acceptance
- Unsupported schema rejection
- Module/topic limits
- Canonical export round-trip shape
- Legacy import normalization
- Challenge limits
- Null task-type payload normalization used by existing CRUD responses

Run:

```powershell
npm test
npm run typecheck
npm run lint
npm run build
```

## Manual scenarios

| Scenario | Expected result |
|---|---|
| Wrong extension | Import blocked with a clear message |
| Empty file | Import blocked |
| File over 700 KB | Import blocked |
| Invalid JSON | Import blocked |
| Unsupported version | Import blocked |
| Missing module title | Import blocked with module location |
| 50 modules | Import blocked |
| 26 topics in a module | Import blocked |
| Valid canonical file | Preview shown before import |
| Double-click import | One track created |
| Network retry with same operation ID | Existing track returned |
| Export/import | Structure and supported metadata preserved |
| Normal dashboard | No edit/delete controls |
| Edit Mode | Track/module/topic/challenge controls revealed |

Live Supabase scenarios require project access. Migration deployment and linked history are verified below; cross-account RLS remains a separate test.

## Live browser verification

Tested with the authenticated QA account on the linked production project:

- The supplied `pythjom-dveleop.learningquest` file passed upload, parsing, canonical schema validation, and preview: 12 modules, 82 topics, 164 checkable steps, and 4 rewards.
- File import succeeded after deployment of the pending migrations and the import fixes. The imported track persisted through reload and displayed its checkable steps.
- Export produced canonical `learningquest` v`1.0.0` data with 12 modules, 82 topics, 164 tasks, and 4 rewards.
- Toggling a task persisted after reload. The public share endpoint returned HTTP 200, and live progress updated from 3/164 to 2/164 and back to 3/164.
- The generated LLM prompt was checked for checklist-task requirements and for keeping learning exercises separate from completion tasks.
- Linked migration history is synchronized locally and remotely through `20261219000000`.
- Public-share progress now includes module tasks and challenges; challenge completion is also shown in the shared view.

The QA account had 3/164 tasks complete at the start of the share test. The supplied source file contained no completion states; the reason for those pre-existing completions was not determined, so they were left unchanged.

Cross-account RLS and import transaction rollback have not been independently tested.

Validation results: 37 unit tests passed; typecheck passed; lint passed with four existing `<img>` optimization warnings; production build passed.
