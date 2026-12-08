# Admin Control Center QA report

## Summary

This report covers source-level implementation only. The Next.js routes and local migration are not deployed. No live/staging database tests or real-account operations were performed.

## Implemented and checked in source

| Area | Result |
|---|---|
| Authentication boundary | Server layout uses the current Supabase user and membership row. |
| Permission boundary | Server wrappers check read permissions; protected database functions also assert permissions from `auth.uid()`. |
| Admin navigation | Sections are filtered by the current role/permission set. |
| Overview | Reads product metrics, user/activity trends, recent registrations/activity, active tracks, and recent admin actions. |
| Users | Search, role/date filters, sorting, bounded pagination, detail, and profile/role forms. |
| Tracks | Read-only list with owner, structure, progress, and share totals. |
| Activity | Search, event-kind/period filters, and pagination. |
| Shares | Read-only listing for testers; admins can confirm and revoke a share. Tokens are masked in the listing. |
| Audit | Search, pagination, result status, and expandable before/after/metadata. |
| Account status, content CRUD, progress repair, rewards | Explicitly unsupported; no success-shaped placeholder actions. |
| Input handling | Query parameters are normalized and bounded; date parsing rejects invalid calendar dates. |
| Focused tests | Query parsing/building and combined permission-helper behavior have unit tests. |
| Unauthenticated route smoke check | `/admin` did not render private dashboard content and produced a redirect marker targeting `/auth?next=%2Fadmin`. |

## Automated checks

Record final results here after running the repository checks:

| Check | Status |
|---|---|
| TypeScript | Passed (`npm run typecheck`) |
| ESLint | Passed with 0 errors; 4 existing `<img>` optimization warnings in non-admin components |
| Focused admin unit tests | Passed (6 tests across permissions and query-parameter files) |
| Full Vitest suite | Passed (30 tests across 8 files) |
| Production build | Passed (`npm run build`); admin routes compiled as dynamic server-rendered routes |
| SQL syntax/integration | Not run; no PostgreSQL execution environment verified |

Existing repository lint may report unrelated image-optimization warnings. Report errors separately from warnings.

## Not tested

- Migration execution or compatibility against the actual Supabase schema.
- Anonymous, member, tester, and admin requests against a real database/RLS configuration.
- Unauthorized direct RPC calls, action tampering, role-change concurrency, or final-admin race behavior.
- Profile uniqueness conflicts under concurrent requests.
- Share revocation against the public share endpoint.
- Pagination/filter query performance on production-sized data.
- Browser behavior, responsive breakpoints, keyboard navigation, and screen-reader output.
- An authenticated admin or tester session; the unauthenticated smoke check does not validate membership lookup against Supabase.
- Initial administrator bootstrap or any production account provisioning.
- Account suspension/deletion, content write paths, progress correction/reset, and rewards.

## Release blockers

1. Review and apply the migration to an isolated staging project; confirm its assumed schema and compile all SQL.
2. Exercise each role/permission combination through both the UI and direct authenticated RPC calls.
3. Verify audit outcomes and sensitive fields in logs; confirm the public share stops resolving after revocation.
4. Run automated tests/build and visual/accessibility QA in staging.
5. Verify production migration history, obtain explicit project-owner approval, and follow the approved release process. Production rollout is not part of this implementation.
