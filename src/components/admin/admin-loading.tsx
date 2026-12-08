type AdminLoadingKind = "overview" | "users" | "tracks" | "activity" | "shares" | "audit" | "user";

const tableHeadings: Record<Exclude<AdminLoadingKind, "overview" | "user">, string[]> = {
  users: ["User", "Access", "Joined", "Tracks", "Progress", "XP", "Last activity"],
  tracks: ["Track", "Owner", "Structure", "Progress", "Shares", "Updated"],
  activity: ["Event", "User", "Track", "XP", "Recorded"],
  shares: ["Track", "Owner", "Created", "Progress", "Link"],
  audit: ["Action", "Actor", "Target", "Result", "Recorded"],
};

function Block({ className = "" }: { className?: string }) {
  return <span className={`admin-loading-block ${className}`} />;
}

function AccessibleStatus({ children }: { children: string }) {
  return <p className="sr-only" role="status">{children}</p>;
}

export function AdminAccessLoading() {
  return (
    <section className="admin-access-loading" aria-busy="true">
      <AccessibleStatus>Checking administrator access</AccessibleStatus>
      <div className="admin-app" aria-hidden="true">
        <aside className="admin-sidebar">
          <div className="admin-brand-row"><span className="admin-brand"><span className="admin-brand-mark">LQ</span><span>Learning Quest<small>ADMIN WORKSPACE</small></span></span></div>
          <p className="admin-nav-label">Workspace</p>
          <div className="admin-nav">{[0, 1, 2, 3].map((item) => <div className="admin-nav-link" key={item}><Block className="admin-loading-icon" /><Block className="admin-loading-nav-line" /></div>)}</div>
          <div className="admin-sidebar-foot"><div className="admin-account"><Block className="admin-loading-avatar" /><Block className="admin-loading-account-line" /></div><Block className="admin-loading-signout" /></div>
        </aside>
        <div className="admin-main">
          <header className="admin-topbar"><Block className="admin-loading-search" /><Block className="admin-loading-top-status" /></header>
          <main className="admin-content admin-access-content">
            <div className="admin-access-check" aria-hidden="true">
              <Block className="admin-access-indicator" />
              <span>Verifying administrator access</span>
            </div>
          </main>
        </div>
      </div>
    </section>
  );
}

function AdminOverviewShape() {
  return (
    <div className="admin-loading-shape">
      <Block className="admin-loading-heading" />
      <div className="admin-loading-metrics">{[0, 1, 2, 3].map((item) => <div key={item}><Block /><Block className="admin-loading-short" /></div>)}</div>
      <div className="admin-loading-panels"><div className="admin-loading-panel"><Block /><Block className="admin-loading-row" /><Block className="admin-loading-row" /><Block className="admin-loading-row" /></div><div className="admin-loading-panel"><Block /><Block className="admin-loading-row" /><Block className="admin-loading-row" /></div></div>
    </div>
  );
}

export function AdminRouteLoading({ kind }: { kind: AdminLoadingKind }) {
  const title = kind === "overview" ? "Loading admin overview" : kind === "user" ? "Loading user details" : `Loading ${kind} data`;
  return (
    <section className={`admin-route-loading admin-route-loading-${kind}`} aria-busy="true">
      <AccessibleStatus>{title}</AccessibleStatus>
      <div aria-hidden="true">
        {kind === "overview" ? <AdminOverviewShape /> : <>
          <Block className="admin-loading-heading" />
          {kind === "user" ? <AdminUserShape /> : <AdminTableShape kind={kind} />}
        </>}
      </div>
    </section>
  );
}

function AdminTableShape({ kind }: { kind: Exclude<AdminLoadingKind, "overview" | "user"> }) {
  const headings = tableHeadings[kind];
  return (
    <>
      <div className="admin-loading-toolbar"><Block className="admin-loading-filter" /><Block className="admin-loading-filter-short" /><Block className="admin-loading-filter-short" /></div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr>{headings.map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
          <tbody>{[0, 1, 2, 3, 4].map((row) => <tr key={row}>{headings.map((heading, column) => <td data-label={heading} key={heading}><Block className={column === 0 ? "admin-loading-cell-wide" : "admin-loading-cell"} /></td>)}</tr>)}</tbody>
        </table>
      </div>
    </>
  );
}

function AdminUserShape() {
  return (
    <>
      <div className="admin-loading-user-kpis">{[0, 1, 2, 3].map((item) => <div className="admin-detail-kpi" key={item}><Block /><Block className="admin-loading-short" /></div>)}</div>
      <div className="admin-loading-user-panels"><div className="admin-panel"><Block /><Block className="admin-loading-row" /><Block className="admin-loading-row" /><Block className="admin-loading-row" /></div><div className="admin-panel"><Block /><Block className="admin-loading-row" /><Block className="admin-loading-row" /></div></div>
    </>
  );
}
