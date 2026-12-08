import Link from "next/link";
import { getAdminContext } from "@/lib/admin/server";
import { getAdminUsers } from "@/lib/admin/queries";
import { adminInitials, formatAdminDate, progressPercent } from "@/lib/admin/format";
import {
  firstParam,
  parseAdminDate,
  parseAdminPage,
  parseAdminPageSize,
  parseAdminSearch,
} from "@/lib/admin/query-params";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { hasAdminPermissions } from "@/lib/admin/permissions";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const search = parseAdminSearch(params.q);
  const roleParam = firstParam(params.role);
  const role = ["admin", "tester", "member"].includes(roleParam) ? roleParam : null;
  const sortParam = firstParam(params.sort);
  const sort = ["oldest", "activity"].includes(sortParam) ? sortParam as "oldest" | "activity" : "newest";
  const createdAfter = parseAdminDate(params.after);
  const createdBefore = parseAdminDate(params.before);
  const page = parseAdminPage(params.page);
  const pageSize = parseAdminPageSize(params.pageSize);
  const filters = {
    q: search,
    role,
    sort,
    after: createdAfter,
    before: createdBefore,
    pageSize,
  };
  const invalidDateRange = createdAfter !== null && createdBefore !== null && createdBefore < createdAfter;
  const context = await getAdminContext();
  const canOpenUserDetail = hasAdminPermissions(context.membership.role, context.membership.permissions, [
    "users.read", "tracks.read", "progress.read", "shares.read",
  ]);
  const result = invalidDateRange ? null : await getAdminUsers(
    context,
    search,
    role,
    sort,
    createdAfter,
    createdBefore,
    page,
    pageSize,
  );

  return (
    <div>
      <header className="admin-page-head">
        <div>
          <span className="admin-eyebrow">People</span>
          <h1>User directory</h1>
          <p>Search accounts, review learning progress, and inspect workspace access.</p>
        </div>
      </header>

      <div className="admin-toolbar">
        <form className="admin-filter" action="/admin/users">
          <label>
            Search users
            <input name="q" defaultValue={search} placeholder="Name, username, or email" maxLength={100} />
          </label>
          <label>
            Access
            <select name="role" defaultValue={role || ""}>
              <option value="">All users</option>
              <option value="member">Standard user</option>
              <option value="tester">Tester</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label>
            Sort
            <select name="sort" defaultValue={sort}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="activity">Recent activity</option>
            </select>
          </label>
          <label>
            Created after
            <input type="date" name="after" defaultValue={createdAfter || ""} />
          </label>
          <label>
            Created before
            <input type="date" name="before" defaultValue={createdBefore || ""} />
          </label>
          <label>
            Per page
            <select name="pageSize" defaultValue={String(pageSize)}>
              {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <button type="submit" className="admin-button admin-button-primary">Apply filters</button>
        </form>
        <span className="admin-result-count">{result ? `${result.total.toLocaleString()} users` : "Check date range"}</span>
      </div>

      {invalidDateRange && <p className="admin-form-error admin-filter-error" role="alert">The “Created before” date must be the same as or later than “Created after”.</p>}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>User</th><th>Access</th><th>Joined</th><th>Tracks</th><th>Progress</th><th>XP</th><th>Last activity</th>
            </tr>
          </thead>
          <tbody>
            {invalidDateRange && (
              <tr><td colSpan={7}><div className="admin-empty"><strong>Invalid date range</strong>Choose a “Created before” date on or after “Created after”.</div></td></tr>
            )}
            {result?.items.map((user) => {
              const percent = progressPercent(user.completedSteps, user.totalSteps);
              return (
                <tr key={user.id}>
                  <td data-label="User">
                    <div className="admin-person">
                      <span className="admin-person-avatar">{adminInitials(user.displayName)}</span>
                      <span className="admin-person-copy">
                        {canOpenUserDetail
                          ? <Link href={`/admin/users/${user.id}`}>{user.displayName || user.username}</Link>
                          : <strong>{user.displayName || user.username}</strong>}
                        <small>@{user.username} · {user.email}</small>
                      </span>
                    </div>
                  </td>
                  <td data-label="Access"><span className={`admin-status ${user.role}`}>{user.role}</span></td>
                  <td data-label="Joined">{formatAdminDate(user.createdAt, true)}</td>
                  <td data-label="Tracks">{user.trackCount.toLocaleString()}</td>
                  <td data-label="Progress">
                    <div className="admin-progress-cell">
                      <span>{user.completedSteps.toLocaleString()} / {user.totalSteps.toLocaleString()}</span>
                      <div className="admin-progress-track" role="progressbar" aria-label={`${user.displayName} learning progress`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                        <i style={{ width: `${percent}%` }} />
                      </div>
                    </div>
                  </td>
                  <td data-label="XP">{user.xp.toLocaleString()}</td>
                  <td data-label="Last activity">{formatAdminDate(user.lastActivityAt)}</td>
                </tr>
              );
            })}
            {result?.items.length === 0 && (
              <tr><td colSpan={7}><div className="admin-empty"><strong>No users match these filters</strong>Try changing the search text or date range.</div></td></tr>
            )}
          </tbody>
        </table>
      </div>

      {result && <AdminPagination pathname="/admin/users" filters={filters} page={page} pageSize={pageSize} total={result.total} />}
    </div>
  );
}
