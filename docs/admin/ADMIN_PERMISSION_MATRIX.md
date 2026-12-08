# Admin permission matrix

## Roles

| Role | Meaning |
|---|---|
| `member` | Normal product user. Has no `admin_memberships` row and cannot open the admin workspace. |
| `tester` | Read-only workspace role. By default receives only the read permissions below. |
| `admin` | Full permission set; may edit profile display name/username, manage privileged roles, and revoke share links. |

The role and permission list is constrained in the proposed migration. The current UI does not support configuring individual tester permissions; the migration provisions the fixed tester read set. Role changes are allowed to admins only, cannot target the acting admin, and cannot remove the final admin.

## Capability matrix

| Capability | Permission | Admin | Tester (default) | Current UI |
|---|---|:---:|:---:|---|
| Product overview | `users.read`, `tracks.read`, `progress.read`, `shares.read`, `audit.read` | Yes | Yes | Read |
| User directory | `users.read`, `tracks.read`, `progress.read` | Yes | Yes | Search, filter, sort, paginate |
| User profile detail | `users.read`, `tracks.read`, `progress.read`, `shares.read` | Yes | Yes | Read |
| Edit display name / username | `users.update` | Yes | No | Update |
| Suspend / delete account | `users.suspend` / `users.delete` | Permission reserved | No | Not implemented |
| Track directory | `tracks.read`, `progress.read`, `shares.read` | Yes | Yes | Read |
| Track/content CRUD | `tracks.create`, `tracks.update`, `tracks.delete`, `content.manage` | Permission reserved | No | Not implemented |
| Activity and progress inspection | `progress.read` | Yes | Yes | Read |
| Progress correction/reset | `progress.correct` / `progress.reset` | Permission reserved | No | Not implemented |
| Reward management | `rewards.manage` | Permission reserved | No | Not implemented; no rewards ledger |
| Share-link directory | `shares.read` | Yes | Yes | Read |
| Revoke share link | `shares.manage` | Yes | No | Update/delete |
| Audit history | `audit.read` | Yes | Yes | Read |
| Change workspace role | `roles.manage` | Yes | No | Update |

## Enforcement

1. Route layout checks the authenticated user and privileged membership before rendering.
2. Navigation only shows sections allowed by the caller's role and permissions.
3. Each server query wrapper checks all read permissions required by the data it returns.
4. Every SQL RPC checks permission again using the caller's `auth.uid()`. A hidden button or forged Server Action request does not grant access.
5. Mutations audit success and denied/invalid attempts in the database. Read access is not represented as a user-visible mutation event.
6. Query endpoints are `SECURITY DEFINER`, use a fixed `search_path`, and are granted only to `authenticated`; unauthenticated `public`/`anon` execution is revoked in the migration.

The matrix describes the **local proposed migration**, not verified production grants or policy state. Validate it in staging after migration application.
