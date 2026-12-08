# Backend scalability roadmap

## Current assessment

The current architecture is a reasonable small-application baseline: Next.js Server Actions, Supabase Auth, a normalized relational schema, owner-scoped RLS, and a small set of SQL RPCs. The main scaling constraints are unpaginated nested track payloads, repeated share polling, an unused dashboard aggregate call, redundant indexes, and unbounded event history. No measured query plans or load tests were available, so recommendations are prioritized by code evidence rather than benchmark results.

## Priority recommendations

### Required now

1. **Verify the live database security surface.** Obtain read-only SQL/catalog access, inspect all RLS/ACL/function definitions, and resolve the unexplained `rls_auto_enable` endpoint before production security assurances.
2. **Make XP idempotent by product rule.** Decide whether XP is awarded once per item or per completion cycle. If once, enforce it transactionally in SQL and add a focused test; the current trigger awards each false-to-true transition.
3. **Verify the latest share migration in deployment.** Token pages depend on the current live query and poll every five seconds; an endpoint name alone does not establish deployed behavior.

### Recommended soon

1. **Remove or use the dashboard stats query.** `get_dashboard_stats()` is called on every dashboard request, but the result is discarded. Avoid the database work until the UI consumes it.
2. **Review duplicate indexes.** Explicit module, task, and challenge `(parent_id, position)` indexes duplicate unique indexes over the same columns. Confirm on staging with catalog and query-plan evidence before removing via migration.
3. **Add targeted FK/owner indexes only when justified.** Candidate columns include `tracks.owner_id`, `track_shares.track_id`, and session/event context FKs. Existing workload filters and FK cascade costs should guide index selection; do not add every FK index blindly.
4. **Align shared progress metrics.** The share page counts module tasks but not challenges, while the dashboard share list includes challenges. Decide the product metric and use one implementation.
5. **Add individual share revocation.** A user currently lacks an obvious UI/API to revoke one token without deleting its track.
6. **Bound SQL payloads.** Zod enforces collection counts and total steps in the Server Action, but direct authenticated RPC callers can bypass those application-level limits. Add database-side bounds if direct RPC exposure is part of the threat/load model.
7. **Clean replaced avatars.** Delete old objects through Storage API after a successful profile-path change, and define account-deletion cleanup.

### Needed only at larger scale

1. **Paginate track lists and nested content** if users or tracks become numerous; `list_user_tracks()` currently returns every owned track and full nested JSON.
2. **Reduce share refresh load** if concurrent viewers make five-second polling expensive. First measure API/database load; consider longer backoff, conditional/version-based payloads, or a scoped Realtime design only if justified.
3. **Archive or partition activity events** only when observed retention/size needs justify operational complexity. Current activity data is append-only and has no retention workflow.
4. **Add observability for RPC latency and errors** and alert on auth/profile-trigger failures, share refresh failures, and storage orphan growth.
5. **Review function payload size and query plans** for `save_track_payload`, `list_user_tracks`, `get_dashboard_stats`, and `get_public_share` before adding caches or services.

## Not necessary now

- Microservices, a separate queue, or a separate analytics database are not justified by current evidence.
- Supabase Realtime is not required merely to meet the current “live share” behavior; current polling already requests fresh data.
- Materialized progress views or event partitioning should wait for measured bottlenecks.

## Future growth notes

- **Large tracks:** Full JSON payload replacement can become expensive and has no SQL-side collection-count cap. Consider smaller targeted RPCs only after measuring.
- **Question banks/progress:** Add explicit question identity/progress only when the feature exists; avoid overloading JSON or activity metadata.
- **Rewards/achievements:** Model a durable ledger or achievement state with idempotency if reward persistence becomes a product requirement.
- **AI generation:** If integrated, use server-side provider calls with quotas, request tracking, and privacy controls; no provider workflow exists today.
- **Backups:** Current per-track JSON export is not a disaster-recovery backup. Establish managed database backup/restore procedures separately.
- **Public sharing:** Preserve token entropy and narrow public fields; monitor polling traffic and provide token revocation.

## Measurement gates

Before any index, pagination, caching, or realtime change, gather: representative track counts and payload sizes, `EXPLAIN (ANALYZE, BUFFERS)` in staging, RPC p50/p95 latency, share-viewer concurrency, event growth rate, and Storage object count/bytes. Do not run `EXPLAIN ANALYZE` against production workloads without approval.
