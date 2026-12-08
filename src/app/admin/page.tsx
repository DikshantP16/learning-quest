import Link from "next/link";
import {
  Activity,
  BookOpenCheck,
  Boxes,
  Timer,
  Link2,
  Network,
  Users,
  Zap,
} from "lucide-react";
import { AdminTrendChart } from "@/components/admin/admin-trend-chart";
import { AdminWelcomeSummary } from "@/components/admin/admin-welcome-summary";
import { getAdminContext } from "@/lib/admin/server";
import { getAdminOverview } from "@/lib/admin/queries";
import { formatAdminDate, adminInitials } from "@/lib/admin/format";
import { firstParam } from "@/lib/admin/query-params";

const metricCards = [
  { key: "totalUsers", label: "Registered users", icon: Users, note: "All profiles" },
  { key: "newUsers", label: "New users", icon: Zap, note: "Within selected period" },
  { key: "activeUsers", label: "Active learners", icon: Activity, note: "At least one learning event" },
  { key: "totalTracks", label: "Learning tracks", icon: Network, note: "Across all accounts" },
  { key: "totalModules", label: "Modules", icon: Boxes, note: "Stored learning modules" },
  { key: "totalTopics", label: "Topics", icon: BookOpenCheck, note: "Stored learning topics" },
  { key: "totalSessions", label: "Study sessions", icon: Timer, note: "Recorded sessions" },
  { key: "publicShares", label: "Share links", icon: Link2, note: "Current public links" },
] as const;

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawDays = firstParam(params.days);
  const days = rawDays === "7" || rawDays === "90" ? Number(rawDays) as 7 | 90 : 30;
  const context = await getAdminContext();
  const overview = await getAdminOverview(context, days);

  return (
    <div>
      {context.membership.role === "admin" && (
        <AdminWelcomeSummary
          overview={overview}
          userId={context.user.id}
          displayName={context.displayName}
        />
      )}
      <header className="admin-page-head">
        <div>
          <span className="admin-eyebrow">Admin overview</span>
          <h1>Good to see you, {context.displayName.split(" ")[0]}</h1>
          <p>Product activity and account summaries from the current Learning Quest database.</p>
        </div>
        <form className="admin-period-form" action="/admin">
          <label htmlFor="admin-period">Reporting period</label>
          <select id="admin-period" className="admin-select" name="days" defaultValue={String(days)}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
          <button className="admin-button" type="submit">Apply</button>
        </form>
      </header>

      <section className="admin-metrics" aria-label="Product metrics">
        {metricCards.map(({ key, label, icon: Icon, note }) => (
          <article className="admin-metric" key={key}>
            <div className="admin-metric-top">
              <span className="admin-metric-label">{label}</span>
              <span className="admin-metric-icon"><Icon aria-hidden="true" /></span>
            </div>
            <div className="admin-metric-value">{overview.metrics[key].toLocaleString()}</div>
            <div className="admin-metric-note">
              {key === "activeUsers" ? `Learning activity · ${overview.periodDays} days` : note}
            </div>
          </article>
        ))}
      </section>

      <section className="admin-grid-two">
        <article className="admin-panel">
          <div className="admin-panel-head">
            <div><h2>User growth</h2><p>New profiles created each day</p></div>
            <span className="admin-status">Last {overview.periodDays} days</span>
          </div>
          <AdminTrendChart values={overview.userGrowth} label="New registrations" />
        </article>
        <article className="admin-panel">
          <div className="admin-panel-head">
            <div><h2>Learning activity</h2><p>Recorded learning events each day</p></div>
            <span className="admin-status">Last {overview.periodDays} days</span>
          </div>
          <AdminTrendChart values={overview.activityTrend} label="Learning events" />
        </article>
      </section>

      <section className="admin-grid-two">
        <article className="admin-panel">
          <div className="admin-panel-head">
            <div><h2>Recent registrations</h2><p>Latest accounts in the product</p></div>
            <Link className="admin-inline-link" href="/admin/users">View users</Link>
          </div>
          {overview.recentUsers.length === 0 ? (
            <div className="admin-empty"><strong>No users yet</strong>New registrations will appear here.</div>
          ) : (
            <div className="admin-inline-list">
              {overview.recentUsers.map((user) => (
                <div className="admin-inline-row" key={user.id}>
                  <span className="admin-initials" aria-hidden="true">{adminInitials(user.displayName)}</span>
                  <span className="admin-inline-copy">
                    <strong>{user.displayName}</strong>
                    <small>@{user.username} · {formatAdminDate(user.createdAt, true)}</small>
                  </span>
                  <Link className="admin-inline-link" href={`/admin/users/${user.id}`}>Open</Link>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="admin-panel">
          <div className="admin-panel-head">
            <div><h2>Most active tracks</h2><p>Tracks with the most events in this period</p></div>
            <Link className="admin-inline-link" href="/admin/tracks">View tracks</Link>
          </div>
          {overview.mostActiveTracks.length === 0 ? (
            <div className="admin-empty"><strong>No learning activity yet</strong>Tracks appear when learners complete steps or record sessions.</div>
          ) : (
            <div className="admin-inline-list">
              {overview.mostActiveTracks.map((track) => (
                <div className="admin-inline-row" key={track.id}>
                  <span className="admin-initials" aria-hidden="true"><Network size={14} /></span>
                  <span className="admin-inline-copy"><strong>{track.title}</strong><small>Learning events · selected period</small></span>
                  <span className="admin-inline-value">{track.activityCount.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="admin-grid-two">
        <article className="admin-panel">
          <div className="admin-panel-head">
            <div><h2>Recent learning activity</h2><p>Latest events recorded across learners</p></div>
            <Link className="admin-inline-link" href="/admin/activity">Explore activity</Link>
          </div>
          {overview.recentActivity.length === 0 ? (
            <div className="admin-empty"><strong>No activity recorded</strong>Learning events will appear here.</div>
          ) : (
            <div className="admin-inline-list">
              {overview.recentActivity.map((event) => (
                <div className="admin-inline-row" key={event.id}>
                  <span className="admin-initials" aria-hidden="true"><Activity size={14} /></span>
                  <span className="admin-inline-copy">
                    <strong>{event.userName} · {event.kind.replaceAll("_", " ")}</strong>
                    <small>{event.trackTitle || "Track unavailable"} · {formatAdminDate(event.createdAt)}</small>
                  </span>
                  <span className="admin-inline-value">+{event.xpDelta} XP</span>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="admin-panel">
          <div className="admin-panel-head">
            <div><h2>Administrative activity</h2><p>Recent actions recorded in the audit history</p></div>
            <Link className="admin-inline-link" href="/admin/audit">Open history</Link>
          </div>
          {overview.recentAdminActions.length === 0 ? (
            <div className="admin-empty"><strong>No admin actions recorded</strong>Reviewed and completed administrative actions will be listed here.</div>
          ) : (
            <div className="admin-inline-list">
              {overview.recentAdminActions.map((action) => (
                <div className="admin-inline-row" key={action.id}>
                  <span className={`admin-status ${action.success ? "success" : "failure"}`}>{action.success ? "Completed" : "Not completed"}</span>
                  <span className="admin-inline-copy">
                    <strong>{action.action.replaceAll(".", " ")}</strong>
                    <small>{action.entityType} · {formatAdminDate(action.createdAt)}</small>
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
