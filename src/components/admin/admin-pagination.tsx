import Link from "next/link";
import { redirect } from "next/navigation";
import { buildAdminHref } from "@/lib/admin/query-params";

export function AdminPagination({
  pathname,
  filters,
  page,
  pageSize,
  total,
}: {
  pathname: string;
  filters: Record<string, string | number | null>;
  page: number;
  pageSize: number;
  total: number;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  if (page > pageCount) redirect(buildAdminHref(pathname, filters, pageCount));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="admin-pagination">
      <span>Showing {start}–{end} of {total.toLocaleString()} records</span>
      <nav aria-label="Pagination">
        {page > 1 ? (
          <Link className="admin-button" href={buildAdminHref(pathname, filters, page - 1)}>Previous</Link>
        ) : <span className="admin-button" aria-disabled="true">Previous</span>}
        <span className="admin-pagination-page">Page {page} of {pageCount}</span>
        {page < pageCount ? (
          <Link className="admin-button" href={buildAdminHref(pathname, filters, page + 1)}>Next</Link>
        ) : <span className="admin-button" aria-disabled="true">Next</span>}
      </nav>
    </div>
  );
}
