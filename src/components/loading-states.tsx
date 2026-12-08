function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`lq-skeleton ${className}`} />;
}

function Brand({ admin = false }: { admin?: boolean }) {
  return admin ? (
    <div className="admin-brand">
      <span className="admin-brand-mark">LQ</span>
      <span>Learning Quest<small>ADMIN WORKSPACE</small></span>
    </div>
  ) : (
    <div className="brand"><span className="brand-mark">✓</span><span>Learning Quest</span></div>
  );
}

export function HomeRouteLoading() {
  return (
    <main className="home-route-loading" aria-busy="true">
      <p className="sr-only" role="status">Preparing Learning Quest</p>
      <div className="home-route-loading-card" aria-hidden="true">
        <div className="home-route-loading-brand">
          <span className="home-route-loading-mark">✓</span>
          <span>Learning Quest</span>
        </div>
        <div className="home-route-loading-content">
          <span className="lq-skeleton home-route-loading-title" />
          <span className="lq-skeleton home-route-loading-line" />
          <span className="lq-skeleton home-route-loading-line home-route-loading-line-short" />
          <div className="home-route-loading-status">
            <span className="loading-spinner" />
            <span>Getting things ready…</span>
          </div>
        </div>
      </div>
    </main>
  );
}

export function DashboardSkeleton() {
  return (
    <main className="lq-loading-page" aria-busy="true">
      <p className="sr-only" role="status">Loading your learning workspace</p>
      <div className="app-shell dashboard-skeleton" aria-hidden="true">
        <aside className="sidebar">
          <Brand />
          <Skeleton className="lq-skeleton-label" />
          <div className="nav-list">
            {[0, 1].map((item) => <div className="nav-btn" key={item}><Skeleton className="lq-skeleton-icon" /><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /></div>)}
          </div>
          <div className="sidebar-divider" />
          <Skeleton className="lq-skeleton-label" />
          <div className="sidebar-track-list">
            {[0, 1, 2].map((item) => <div className="track-shortcut" key={item}><Skeleton className="lq-skeleton-dot" /><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /></div>)}
          </div>
          <div className="sidebar-spacer" />
          <div className="account-card">
            <Skeleton className="lq-skeleton-avatar" />
            <div className="account-meta"><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /></div>
          </div>
        </aside>
        <section className="main">
          <header className="topbar">
            <div className="page-heading"><div><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /><Skeleton className="lq-skeleton-title" /></div></div>
            <div className="header-actions">
              <Skeleton className="lq-skeleton-avatar" />
              {[0, 1, 2].map((item) => <Skeleton className="lq-skeleton-button" key={item} />)}
            </div>
          </header>
          <section className="continue-learning">
            <div><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /><Skeleton className="lq-skeleton-title lq-skeleton-title-medium" /><Skeleton className="lq-skeleton-line lq-skeleton-line-long" /></div>
            <div className="lq-skeleton-progress"><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /><Skeleton className="lq-skeleton-track" /></div>
            <Skeleton className="lq-skeleton-button lq-skeleton-button-primary" />
          </section>
          <section className="hero">
            <div className="hero-copy"><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /><Skeleton className="lq-skeleton-title lq-skeleton-title-medium" /><Skeleton className="lq-skeleton-line lq-skeleton-line-long" /></div>
            <div className="hero-progress"><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /><Skeleton className="lq-skeleton-track" /></div>
          </section>
          <section className="metrics">
            {[0, 1, 2].map((item) => <div className="metric" key={item}><Skeleton className="lq-skeleton-icon" /><div><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /></div></div>)}
          </section>
          <div className="section-heading"><div><Skeleton className="lq-skeleton-title lq-skeleton-title-short" /><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /></div><Skeleton className="lq-skeleton-button" /></div>
          <div className="module-list">
            {[0, 1].map((item) => (
              <article className="module-card lq-skeleton-module" key={item}>
                <div className="module-header"><Skeleton className="lq-skeleton-icon" /><div className="module-info"><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /></div></div>
                <Skeleton className="lq-skeleton-track" />
                <div className="task-list">{[0, 1, 2].map((row) => <div className="task-row" key={row}><Skeleton className="lq-skeleton-check" /><Skeleton className={`lq-skeleton-line ${row === 1 ? "lq-skeleton-line-short" : "lq-skeleton-line-long"}`} /></div>)}</div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

export function AuthSkeleton() {
  return (
    <main className="auth-page lq-auth-skeleton" aria-busy="true">
      <p className="sr-only" role="status">Loading account page</p>
      <section className="auth-art" aria-hidden="true">
        <Brand />
        <div className="auth-art-copy"><Skeleton className="lq-skeleton-title lq-skeleton-title-large" /><Skeleton className="lq-skeleton-line lq-skeleton-line-long" /><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /></div>
        <Skeleton className="lq-skeleton-line lq-skeleton-line-medium" />
      </section>
      <section className="auth-form-side" aria-hidden="true">
        <div className="auth-form">
          <Skeleton className="lq-skeleton-line lq-skeleton-line-medium lq-auth-back" />
          <Skeleton className="lq-skeleton-line lq-skeleton-line-short" />
          <Skeleton className="lq-skeleton-title lq-skeleton-title-auth" />
          <Skeleton className="lq-skeleton-line lq-skeleton-line-long lq-auth-subtitle" />
          {[0, 1].map((item) => <div className="lq-auth-field" key={item}><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /><Skeleton className="lq-skeleton-input" /></div>)}
          <Skeleton className="lq-skeleton-button lq-skeleton-button-primary lq-auth-submit" />
        </div>
      </section>
    </main>
  );
}

export function PublicShareSkeleton() {
  return (
    <main className="share-mode lq-share-loading" aria-busy="true">
      <p className="sr-only" role="status">Loading shared learning progress</p>
      <div className="share-view lq-share-skeleton" aria-hidden="true">
        <header className="share-topbar">
          <Brand />
          <span className="share-private-note">Shared Learning Journey</span>
        </header>
        <section className="share-profile-strip">
          <div className="share-profile">
            <Skeleton className="lq-skeleton-avatar lq-share-avatar" />
            <div className="share-profile-copy"><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /><Skeleton className="lq-skeleton-line lq-skeleton-line-long" /><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /></div>
          </div>
          <div className="share-profile-progress"><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /><Skeleton className="lq-skeleton-track" /></div>
          <div className="share-profile-metrics"><div><Skeleton className="lq-skeleton-icon" /><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /></div><div><Skeleton className="lq-skeleton-icon" /><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /></div></div>
        </section>
        <section className="lq-share-journey">
          <div className="lq-share-journey-heading"><Skeleton className="lq-skeleton-title lq-skeleton-title-short" /><Skeleton className="lq-skeleton-button" /></div>
          {[0, 1, 2].map((item) => <div className="lq-share-module" key={item}><div className="lq-share-module-head"><Skeleton className="lq-skeleton-icon" /><div><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /><Skeleton className="lq-skeleton-line lq-skeleton-line-short" /></div><Skeleton className="lq-skeleton-track" /></div><div className="lq-share-topic"><Skeleton className="lq-skeleton-dot" /><Skeleton className="lq-skeleton-line lq-skeleton-line-long" /></div><div className="lq-share-topic"><Skeleton className="lq-skeleton-dot" /><Skeleton className="lq-skeleton-line lq-skeleton-line-medium" /></div></div>)}
        </section>
      </div>
    </main>
  );
}
