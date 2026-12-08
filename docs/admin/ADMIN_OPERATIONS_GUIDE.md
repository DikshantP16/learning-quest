# Admin Control Center operations guide

## Before enabling

The admin console is not production-ready until all of these are complete:

1. Confirm a staging project and a synthetic test account are available.
2. Obtain authorized read-only access to the target database catalog and migration history. Confirm the current schema and migration ordering.
3. Review `supabase/migrations/20261215000000_admin_control_center.sql` against that schema. In particular, verify underlying table/column names, SQL compilation, `SECURITY DEFINER` ownership/search paths, grants, permission helpers, indexes, and RLS.
4. Apply the migration to staging through the team's normal migration process and test the full permission matrix and audited operations.
5. Approve a production change window, backup/recovery plan, and deployment owner. Do not apply this migration manually to production as part of this task.
6. Provision the initial administrator only through the approved Supabase account workflow. Independently verify the Auth UUID, username, and email, review `supabase/admin/bootstrap-admin.template.sql`, and run it only via the authorized operator channel after the migration is installed. Set or reset the password through Supabase Auth; never send it in chat or store it in SQL.

The migration has **not** been applied locally or remotely by this implementation task. No administrator membership or account UUID has been provisioned.

## Access and roles

- Sign in through the normal Learning Quest authentication flow, then visit `/admin`.
- Members are redirected to the product sign-in flow when unauthenticated and otherwise receive no admin workspace.
- Admins can view all sections and perform the supported profile, role, and share operations.
- Testers receive read-only data visibility. The default migration grant gives them `users.read`, `tracks.read`, `progress.read`, `shares.read`, and `audit.read`.
- Administrators cannot change their own workspace role. The final administrator cannot be demoted until another administrator has been assigned.
- Do not share admin sessions or store passwords, service-role keys, or recovery material in this repository.

When an administrator opens the overview, a welcome snapshot shows account totals, recent account growth, learner activity, track/module/topic/session/share totals, recent signups, and the most active tracks. Dismissing it hides it until the administrator signs out and signs in again.

## Supported tasks

### Review users

Open **Users**, search by display name, username, or email, optionally filter by role and account-creation dates, and choose a sort order/page size. Open a row for profile, tracks, events, sessions, and current share links.

### Edit a profile

Admins can update display name and username. The operation validates input and uniqueness in the database and reports conflicts in the UI. Email, password, account deletion, and suspension are not supported here.

### Change workspace access

Admins can grant `admin` or `tester` access or return a privileged user to the normal `member` role. Confirm the selected identity before saving. Role changes are audited; failed/self/final-admin changes are rejected.

### Revoke a public share

Open **Share links**, verify the owner and track, then confirm **Revoke link**. Revocation deletes that share record; it cannot be undone through this UI. This does not delete the underlying track.

### Review audit history

Use the audit filters and expand before/after/metadata disclosures when investigating a change. Audit records may contain profile values or internal identifiers; access them only for an authorized operational purpose.

## Unsupported operations

Do not use this console for account suspension/deletion, track/content editing, progress correction/reset, rewards, or bulk exports. Those features need product-specific data models, impact review, audit design, and recovery procedures before implementation. The current database has no account-status or reward ledger tables.

## Troubleshooting

| Symptom | Safe next step |
|---|---|
| “Admin setup is not ready” | Confirm the migration was applied to the correct environment and that the user has a readable membership row. Do not grant service-role access to the app. |
| Page reports a generic admin query failure | Check server logs for the RPC error code, verify migration version/schema in the same environment, and verify all permissions required by that page. Avoid copying user data or secrets into tickets. |
| Profile save says username is taken | Ask the operator to choose another valid username; do not edit the database around the unique constraint. |
| Role change is refused | Check self-change and final-admin safeguards; provision another verified admin before demoting the current final admin. |
| Share revocation says unavailable | Refresh the directory. The link may already have been revoked or removed. |
| A user cannot access `/admin` | Verify identity and assigned role through an approved operator process; membership provisioning is not publicly self-service. |

## Rollback and incident response

- Preserve the database backup and migration history before any deployment.
- If a deployment fails, pause further operations and capture sanitized server-side error codes and the migration's applied version.
- Do not drop admin tables or manually recreate a membership as an emergency shortcut.
- Rollback must be planned with the database owner; consider whether memberships and audit records need preservation or export under the project's retention policy.
- For a compromised admin session, use the standard Supabase Auth/session revocation procedure and rotate credentials through the approved secret-management process.

## Current verification boundary

The UI has not been tested against a staging or production Supabase database. SQL execution, migration application, real Auth provisioning, authenticated CRUD, browser/responsive verification, and live deployment were not performed.
