import Link from "next/link";
import { getAdminContext } from "@/lib/admin/server";
import { getAdminTracks } from "@/lib/admin/queries";
import { adminInitials, formatAdminDate, progressPercent } from "@/lib/admin/format";
import { parseAdminPage, parseAdminPageSize, parseAdminSearch } from "@/lib/admin/query-params";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { hasAdminPermissions } from "@/lib/admin/permissions";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function AdminTracksPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const search = parseAdminSearch(params.q);
  const page = parseAdminPage(params.page);
  const pageSize = parseAdminPageSize(params.pageSize);
  const context = await getAdminContext();
  const result = await getAdminTracks(context, search, page, pageSize);
  const canOpenUserDetail = hasAdminPermissions(context.membership.role, context.membership.permissions, [
    "users.read", "tracks.read", "progress.read", "shares.read",
  ]);
  const filters = { q: search, pageSize };

  return (
    <div>
      <header className="admin-page-head">
        <div>
          <span className="admin-eyebrow">Learning content</span>
          <h1>Learning tracks</h1>
          <p>Review track ownership, structure, learner progress, and share-link counts.</p>
        </div>
      </header>

      <div className="admin-toolbar">
        <form className="admin-filter" action="/admin/tracks">
          <label>
            Search tracks or owners
            <input name="q" defaultValue={search} maxLength={100} placeholder="Track title, owner, or username" />
          </label>
          <label>
            Per page
            <select name="pageSize" defaultValue={String(pageSize)}>
              {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <button type="submit" className="admin-button admin-button-primary">Search</button>
        </form>
        <span className="admin-result-count">{result.total.toLocaleString()} tracks</span>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr><th>Track</th><th>Owner</th><th>Structure</th><th>Progress</th><th>Shares</th><th>Updated</th></tr>
          </thead>
          <tbody>
            {result.items.map((track) => {
              const percent = progressPercent(track.completedSteps, track.stepCount);
              return (
                <tr key={track.id}>
                  <td data-label="Track">
                    <span className="admin-person-copy">
                      <strong>{track.title}</strong>
                      <small>{track.subtitle || track.description || "No description"}</small>
                    </span>
                  </td>
                  <td data-label="Owner">
                    <div className="admin-person">
                      <span className="admin-person-avatar">{adminInitials(track.ownerName)}</span>
                      <span className="admin-person-copy">
                        {canOpenUserDetail
                          ? <Link href={`/admin/users/${track.ownerId}`}>{track.ownerName}</Link>
                          : <strong>{track.ownerName}</strong>}
                        <small>@{track.ownerUsername}</small>
                      </span>
                    </div>
                  </td>
                  <td data-label="Structure">{track.moduleCount} modules · {track.topicCount} topics</td>
                  <td data-label="Progress">
                    <div className="admin-progress-cell">
                      <span>{track.completedSteps} / {track.stepCount} steps</span>
                      <div className="admin-progress-track" role="progressbar" aria-label={`${track.title} progress`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                        <i style={{ width: `${percent}%` }} />
                      </div>
                    </div>
                  </td>
                  <td data-label="Shares">{track.shareCount.toLocaleString()}</td>
                  <td data-label="Updated">{formatAdminDate(track.updatedAt, true)}</td>
                </tr>
              );
            })}
            {result.items.length === 0 && (
              <tr><td colSpan={6}><div className="admin-empty"><strong>No tracks match your search</strong>Try searching by a different title or owner.</div></td></tr>
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination pathname="/admin/tracks" filters={filters} page={page} pageSize={pageSize} total={result.total} />
      <p className="admin-help admin-scope-note">Track and learning-content editing are not enabled in this console. Existing content is shown as read-only.</p>
    </div>
  );
}
