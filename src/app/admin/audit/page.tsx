import { getAdminContext } from "@/lib/admin/server";
import { getAdminAudit } from "@/lib/admin/queries";
import { formatAdminDate } from "@/lib/admin/format";
import { parseAdminPage, parseAdminPageSize, parseAdminSearch } from "@/lib/admin/query-params";
import { AdminPagination } from "@/components/admin/admin-pagination";

type SearchParams = Record<string, string | string[] | undefined>;

function AuditValues({ value, label }: { value: Record<string, unknown> | null; label: string }) {
  if (!value) return null;
  return (
    <details>
      <summary>{label}</summary>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </details>
  );
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const search = parseAdminSearch(params.q);
  const page = parseAdminPage(params.page);
  const pageSize = parseAdminPageSize(params.pageSize);
  const context = await getAdminContext();
  const result = await getAdminAudit(context, search, page, pageSize);

  return (
    <div>
      <header className="admin-page-head">
        <div>
          <span className="admin-eyebrow">Accountability</span>
          <h1>Audit history</h1>
          <p>Administrative changes and attempted actions recorded by the admin control center.</p>
        </div>
      </header>

      <div className="admin-toolbar">
        <form className="admin-filter" action="/admin/audit">
          <label>
            Search audit history
            <input name="q" defaultValue={search} maxLength={100} placeholder="Action, entity, or account ID" />
          </label>
          <label>
            Per page
            <select name="pageSize" defaultValue={String(pageSize)}>
              {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <button type="submit" className="admin-button admin-button-primary">Search</button>
        </form>
        <span className="admin-result-count">{result.total.toLocaleString()} records</span>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Result</th><th>Action</th><th>Entity</th><th>Actor / target</th><th>Time</th><th>Details</th></tr></thead>
          <tbody>
            {result.items.map((entry) => (
              <tr key={entry.id}>
                <td data-label="Result"><span className={`admin-status ${entry.success ? "success" : "failure"}`}>{entry.success ? "Completed" : "Failed"}</span></td>
                <td data-label="Action">{entry.action.replaceAll(".", " ")}</td>
                <td data-label="Entity">{entry.entityType}{entry.entityId ? <small className="admin-block">{entry.entityId}</small> : null}</td>
                <td data-label="Actor / target">
                  <span className="admin-person-copy">
                    <small>Actor: {entry.actorUserId || "System"}</small>
                    <small>Target: {entry.targetUserId || "—"}</small>
                  </span>
                </td>
                <td data-label="Time">{formatAdminDate(entry.createdAt)}</td>
                <td data-label="Details">
                  <div className="admin-audit-detail">
                    <AuditValues value={entry.beforeValues} label="Before" />
                    <AuditValues value={entry.afterValues} label="After" />
                    <AuditValues value={entry.metadata} label="Metadata" />
                  </div>
                </td>
              </tr>
            ))}
            {result.items.length === 0 && (
              <tr><td colSpan={6}><div className="admin-empty"><strong>No audit events found</strong>Actions are recorded after the audit migration is installed and admin operations are used.</div></td></tr>
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination pathname="/admin/audit" filters={{ q: search, pageSize }} page={page} pageSize={pageSize} total={result.total} />
    </div>
  );
}
