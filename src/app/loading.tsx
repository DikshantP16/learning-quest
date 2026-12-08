export default function Loading() {
  return (
    <main className="route-loading" role="status" aria-live="polite" aria-label="Loading your learning space">
      <div className="route-loading-shell">
        <div className="route-loading-brand">
          <span className="route-loading-mark" aria-hidden="true">LQ</span>
          <span><strong>Learning Quest</strong><small>YOUR NEXT MILESTONE STARTS HERE</small></span>
        </div>
        <section className="route-loading-card" aria-hidden="true">
          <div className="route-loading-profile">
            <span className="route-loading-avatar route-loading-shimmer" />
            <div className="route-loading-profile-copy">
              <span className="route-loading-line short route-loading-shimmer" />
              <span className="route-loading-line long route-loading-shimmer" />
            </div>
            <span className="route-loading-chip route-loading-shimmer" />
          </div>
          <div className="route-loading-progress">
            <div className="route-loading-progress-label">
              <span className="route-loading-line medium route-loading-shimmer" />
              <span className="route-loading-line tiny route-loading-shimmer" />
            </div>
            <span className="route-loading-progress-track"><i /></span>
          </div>
          <div className="route-loading-journey">
            {[0, 1, 2].map((step) => (
              <div className="route-loading-step" key={step}>
                <span className={`route-loading-node${step === 1 ? " active" : ""}`} />
                <span className={`route-loading-step-card route-loading-shimmer${step === 1 ? " featured" : ""}`}>
                  <i className="route-loading-line medium" />
                  <i className="route-loading-line short" />
                </span>
              </div>
            ))}
          </div>
        </section>
        <p className="route-loading-caption"><span className="route-loading-pulse" aria-hidden="true" />Preparing your learning journey</p>
      </div>
    </main>
  );
}
