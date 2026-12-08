import { getAdminContext } from "@/lib/admin/server";
import { getAdminShares } from "@/lib/admin/queries";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { formatAdminDate } from "@/lib/admin/format";
import { parseAdminPage, parseAdminPageSize, parseAdminSearch } from "@/lib/admin/query-params";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { AdminRevokeShareButton } from "@/components/admin/admin-revoke-share-button";
import Link from "next/link";
import { hasAdminPermissions } from "@/lib/admin/permissions";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function AdminSharesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const search = parseAdminSearch(params.q);
  const page = parseAdminPage(params.page);
  const pageSize = parseAdminPageSize(params.pageSize);
  const context = await getAdminContext();
  const result = await getAdminShares(context, search, page, pageSize);
  const canManageShares = hasAdminPermission(context.membership.role, context.membership.permissions, "shares.manage");
  const canOpenUserDetail = hasAdminPermissions(context.membership.role, context.membership.permissions, [
    "users.read", "tracks.read", "progress.read", "shares.read",
  ]);

  return (
    <div>
      <header className="admin-page-head">
        <div>
          <span className="admin-eyebrow">Sharing</span>
          <h1>Public share links</h1>
          <p>Review current links and revoke access when necessary. Revocation is permanent.</p>
        </div>
      </header>

      <div className="admin-toolbar">
        <form className="admin-filter" action="/admin/shares">
          <label>
            Search links
            <input name="q" defaultValue={search} maxLength={100} placeholder="Track or owner name" />
          </label>
          <label>
            Per page
            <select name="pageSize" defaultValue={String(pageSize)}>
              {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <button type="submit" className="admin-button admin-button-primary">Search</button>
        </form>
        <span className="admin-result-count">{result.total.toLocaleString()} active links</span>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Track</th><th>Owner</th><th>Created</th><th>Link identifier</th><th>Action</th></tr></thead>
          <tbody>
            {result.items.map((share) => (
              <tr key={share.id}>
                <td data-label="Track">{share.trackTitle}</td>
                <td data-label="Owner">
                  <span className="admin-person-copy">
                    {canOpenUserDetail
                      ? <Link href={`/admin/users/${share.ownerId}`}>{share.ownerName}</Link>
                      : <strong>{share.ownerName}</strong>}
                    <small>@{share.ownerUsername}</small>
                  </span>
                </td>
                <td data-label="Created">{formatAdminDate(share.createdAt)}</td>
                <td data-label="Link identifier"><code className="admin-token-preview">…{share.token.slice(-8)}</code></td>
                <td data-label="Action">
                  {canManageShares
                    ? <AdminRevokeShareButton shareId={share.id} />
                    : <span className="admin-muted">Read only</span>}
                </td>
              </tr>
            ))}
            {result.items.length === 0 && (
              <tr><td colSpan={5}><div className="admin-empty"><strong>No active links found</strong>Links appear here after users share their learning progress.</div></td></tr>
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination pathname="/admin/shares" filters={{ q: search, pageSize }} page={page} pageSize={pageSize} total={result.total} />
    </div>
  );
}
