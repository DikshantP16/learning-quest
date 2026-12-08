import { Activity, Timer } from "lucide-react";
import Link from "next/link";
import { getAdminContext } from "@/lib/admin/server";
import { getAdminActivity } from "@/lib/admin/queries";
import { formatAdminDate, formatDuration } from "@/lib/admin/format";
import {
  firstParam,
  parseAdminPage,
  parseAdminPageSize,
  parseAdminSearch,
} from "@/lib/admin/query-params";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { hasAdminPermissions } from "@/lib/admin/permissions";

type SearchParams = Record<string, string | string[] | undefined>;
const activityKinds = ["task_completed", "challenge_completed", "study_session"] as const;

export default async function AdminActivityPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const search = parseAdminSearch(params.q);
  const kindValue = firstParam(params.kind);
  const kind = activityKinds.includes(kindValue as typeof activityKinds[number])
    ? kindValue as typeof activityKinds[number]
    : null;
  const rawDays = firstParam(params.days);
  const days = rawDays === "7" || rawDays === "90" ? Number(rawDays) as 7 | 90 : 30;
  const page = parseAdminPage(params.page);
  const pageSize = parseAdminPageSize(params.pageSize);
  const context = await getAdminContext();
  const result = await getAdminActivity(context, search, kind, days, page, pageSize);
  const canOpenUserDetail = hasAdminPermissions(context.membership.role, context.membership.permissions, [
    "users.read", "tracks.read", "progress.read", "shares.read",
  ]);
  const filters = { q: search, kind, days, pageSize };

  return (
    <div>
      <header className="admin-page-head">
        <div>
          <span className="admin-eyebrow">Learner insights</span>
          <h1>Learning activity</h1>
          <p>Review completed steps and study sessions recorded during the selected period.</p>
        </div>
      </header>

      <div className="admin-toolbar">
        <form className="admin-filter" action="/admin/activity">
          <label>
            Search activity
            <input name="q" defaultValue={search} placeholder="User, username, or track" maxLength={100} />
          </label>
          <label>
            Event type
            <select name="kind" defaultValue={kind || ""}>
              <option value="">All event types</option>
              <option value="task_completed">Task completed</option>
              <option value="challenge_completed">Challenge completed</option>
              <option value="study_session">Study session</option>
            </select>
          </label>
          <label>
            Period
            <select name="days" defaultValue={String(days)}>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </label>
          <label>
            Per page
            <select name="pageSize" defaultValue={String(pageSize)}>
              {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <button type="submit" className="admin-button admin-button-primary">Apply filters</button>
        </form>
        <span className="admin-result-count">{result.total.toLocaleString()} events</span>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr><th>Event</th><th>User</th><th>Track</th><th>Recorded</th><th>Duration</th><th>XP</th></tr>
          </thead>
          <tbody>
            {result.items.map((event) => (
              <tr key={event.id}>
                <td data-label="Event">
                  <span className="admin-event-kind">
                    {event.kind === "study_session" ? <Timer size={14} /> : <Activity size={14} />}
                    {event.kind.replaceAll("_", " ")}
                  </span>
                </td>
                <td data-label="User">
                  <span className="admin-person-copy">
                    {canOpenUserDetail
                      ? <Link href={`/admin/users/${event.userId}`}>{event.userName}</Link>
                      : <strong>{event.userName}</strong>}
                    <small>@{event.username}</small>
                  </span>
                </td>
                <td data-label="Track">{event.trackTitle || "—"}</td>
                <td data-label="Recorded">{formatAdminDate(event.createdAt)}</td>
                <td data-label="Duration">{event.durationSeconds === null ? "—" : formatDuration(event.durationSeconds)}</td>
                <td data-label="XP">{event.xpDelta > 0 ? `+${event.xpDelta}` : event.xpDelta}</td>
              </tr>
            ))}
            {result.items.length === 0 && (
              <tr><td colSpan={6}><div className="admin-empty"><strong>No activity found</strong>Try another period, event type, or search.</div></td></tr>
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination pathname="/admin/activity" filters={filters} page={page} pageSize={pageSize} total={result.total} />
    </div>
  );
}
