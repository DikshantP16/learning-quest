import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity, Clock3, Link2, Network, Sparkles } from "lucide-react";
import { AdminUserProfileForm } from "@/components/admin/admin-user-profile-form";
import { AdminUserRoleForm } from "@/components/admin/admin-user-role-form";
import { AdminRevokeShareButton } from "@/components/admin/admin-revoke-share-button";
import { getAdminContext } from "@/lib/admin/server";
import { getAdminUserDetail } from "@/lib/admin/queries";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { adminInitials, formatAdminDate, formatDuration, progressPercent } from "@/lib/admin/format";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(userId)) notFound();

  const context = await getAdminContext();
  const user = await getAdminUserDetail(context, userId);
  const canEditProfile = hasAdminPermission(context.membership.role, context.membership.permissions, "users.update");
  const canManageRoles = hasAdminPermission(context.membership.role, context.membership.permissions, "roles.manage");
  const canManageShares = hasAdminPermission(context.membership.role, context.membership.permissions, "shares.manage");
  const percent = progressPercent(user.summary.completedSteps, user.summary.totalSteps);

  return (
    <div>
      <header className="admin-page-head">
        <div>
          <Link className="admin-inline-link" href="/admin/users">← Back to users</Link>
          <h1 className="admin-user-heading">
            <span className="admin-person-avatar">{adminInitials(user.profile.displayName)}</span>
            {user.profile.displayName || user.profile.username}
          </h1>
          <p>@{user.profile.username} · Joined {formatAdminDate(user.profile.createdAt, true)}</p>
        </div>
        <span className={`admin-status ${user.profile.role}`}>{user.profile.role}</span>
      </header>

      <section className="admin-detail-kpis">
        <article className="admin-detail-kpi"><strong>{user.profile.xp.toLocaleString()}</strong><span>Experience points</span></article>
        <article className="admin-detail-kpi"><strong>{user.summary.trackCount.toLocaleString()}</strong><span>Learning tracks</span></article>
        <article className="admin-detail-kpi">
          <strong>{percent}%</strong>
          <span>{user.summary.completedSteps.toLocaleString()} of {user.summary.totalSteps.toLocaleString()} steps complete</span>
        </article>
        <article className="admin-detail-kpi"><strong>{user.summary.sessionCount.toLocaleString()}</strong><span>Study sessions</span></article>
      </section>

      <section className="admin-profile-layout admin-user-sections">
        <div className="admin-detail-stack">
          <article className="admin-panel">
            <div className="admin-panel-head"><div><h2>Profile information</h2><p>Profile data shown in the Learning Quest product</p></div></div>
            <dl className="admin-readonly-fields admin-profile-meta">
              <div><dt>Email</dt><dd>{user.profile.email}</dd></div>
              <div><dt>Created</dt><dd>{formatAdminDate(user.profile.createdAt)}</dd></div>
              <div><dt>Last profile update</dt><dd>{formatAdminDate(user.profile.updatedAt)}</dd></div>
            </dl>
            {canEditProfile ? (
              <AdminUserProfileForm userId={user.profile.id} displayName={user.profile.displayName} username={user.profile.username} />
            ) : (
              <dl className="admin-readonly-fields">
                <div><dt>Username</dt><dd>@{user.profile.username}</dd></div>
              </dl>
            )}
          </article>

          <article className="admin-panel">
            <div className="admin-panel-head"><div><h2>Learning tracks</h2><p>Tracks owned by this account</p></div></div>
            {user.tracks.length === 0 ? (
              <div className="admin-empty"><strong>No tracks yet</strong>This user has not created a learning track.</div>
            ) : (
              <div className="admin-inline-list">
                {user.tracks.map((track) => (
                  <div className="admin-inline-row" key={track.id}>
                    <span className="admin-initials"><Network size={14} /></span>
                    <span className="admin-inline-copy">
                      <strong>{track.title}</strong>
                      <small>{track.moduleCount} modules · {track.topicCount} topics · {track.shareCount} share links</small>
                    </span>
                    <span className="admin-inline-value">{formatAdminDate(track.updatedAt, true)}</span>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="admin-panel">
            <div className="admin-panel-head"><div><h2>Recent activity</h2><p>{user.summary.eventCount.toLocaleString()} recorded events in total</p></div></div>
            {user.activity.length === 0 ? (
              <div className="admin-empty"><strong>No activity recorded</strong>Progress events will appear here as the user learns.</div>
            ) : (
              <div className="admin-inline-list">
                {user.activity.map((event) => (
                  <div className="admin-inline-row" key={event.id}>
                    <span className="admin-initials"><Activity size={14} /></span>
                    <span className="admin-inline-copy">
                      <strong>{event.kind.replaceAll("_", " ")}</strong>
                      <small>{event.trackTitle || "Track unavailable"} · {formatAdminDate(event.createdAt)}</small>
                    </span>
                    <span className="admin-inline-value">+{event.xpDelta} XP</span>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>

        <div className="admin-detail-stack">
          <article className="admin-panel">
            <div className="admin-panel-head"><div><h2>Workspace access</h2><p>Assign access to this admin workspace</p></div></div>
            {canManageRoles ? (
              <AdminUserRoleForm userId={user.profile.id} currentRole={user.profile.role} disabled={context.user.id === user.profile.id} />
            ) : <p className="admin-help">You have read-only access to workspace roles.</p>}
          </article>

          <article className="admin-panel">
            <div className="admin-panel-head"><div><h2>Study sessions</h2><p>Most recent recorded sessions</p></div></div>
            {user.sessions.length === 0 ? (
              <div className="admin-empty"><strong>No study sessions</strong>Sessions will appear after the user records learning time.</div>
            ) : (
              <div className="admin-inline-list">
                {user.sessions.map((session) => (
                  <div className="admin-inline-row" key={session.id}>
                    <span className="admin-initials"><Clock3 size={14} /></span>
                    <span className="admin-inline-copy">
                      <strong>{session.trackTitle || "Study session"}</strong>
                      <small>{formatAdminDate(session.startedAt)} · {session.endedAt ? "Ended" : "In progress"}</small>
                    </span>
                    <span className="admin-inline-value">{formatDuration(session.durationSeconds)}</span>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="admin-panel">
            <div className="admin-panel-head"><div><h2>Public share links</h2><p>Links currently associated with this user&apos;s tracks</p></div></div>
            {user.shares.length === 0 ? (
              <div className="admin-empty"><strong>No active share links</strong>This user&apos;s tracks have no share links.</div>
            ) : (
              <div className="admin-inline-list">
                {user.shares.map((share) => (
                  <div className="admin-inline-row admin-user-share-row" key={share.id}>
                    <span className="admin-initials"><Link2 size={14} /></span>
                    <span className="admin-inline-copy">
                      <strong>{share.trackTitle}</strong>
                      <small>Created {formatAdminDate(share.createdAt, true)} · Token ending {share.token.slice(-4)}</small>
                    </span>
                    {canManageShares && <AdminRevokeShareButton shareId={share.id} />}
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="admin-panel">
            <div className="admin-panel-head"><div><h2>Account state</h2><p>Current schema limitations</p></div><Sparkles size={16} aria-hidden="true" /></div>
            <p className="admin-help">Account suspension and deletion are not enabled because the current database has no account-status or safe deletion workflow. No account data was changed.</p>
          </article>
        </div>
      </section>
    </div>
  );
}
