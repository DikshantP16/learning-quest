"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { AdminOverview } from "@/lib/admin/types";
import { ADMIN_WELCOME_STORAGE_KEY } from "@/lib/admin/welcome";

const summaryMetrics = [
  ["Registered accounts", "totalUsers"],
  ["New accounts", "newUsers"],
  ["Active learners", "activeUsers"],
  ["Learning tracks", "totalTracks"],
  ["Modules", "totalModules"],
  ["Topics", "totalTopics"],
  ["Study sessions", "totalSessions"],
  ["Public share links", "publicShares"],
] as const;

export function AdminWelcomeSummary({
  overview,
  userId,
  displayName,
}: {
  overview: AdminOverview;
  userId: string;
  displayName: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const storageKey = `${ADMIN_WELCOME_STORAGE_KEY}:${userId}`;

  useEffect(() => {
    if (
      window.sessionStorage.getItem(storageKey) !== "dismissed" &&
      dialogRef.current &&
      !dialogRef.current.open
    ) {
      dialogRef.current.showModal();
    }
  }, [storageKey]);

  function dismiss() {
    window.sessionStorage.setItem(storageKey, "dismissed");
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      className="admin-welcome-dialog"
      aria-labelledby="admin-welcome-title"
      onClose={() => window.sessionStorage.setItem(storageKey, "dismissed")}
    >
      <div className="admin-welcome-content">
        <header className="admin-welcome-header">
          <div>
            <span className="admin-eyebrow">Admin snapshot</span>
            <h2 id="admin-welcome-title">Welcome, {displayName.split(" ")[0]}</h2>
            <p>Here&apos;s what&apos;s happening across Learning Quest.</p>
          </div>
          <button className="admin-welcome-close" type="button" onClick={dismiss} aria-label="Close overview">
            <X aria-hidden="true" />
          </button>
        </header>

        <p className="admin-welcome-period">
          Lifetime totals · new accounts and activity in the last {overview.periodDays} days
        </p>
        <section className="admin-welcome-metrics" aria-label="Database overview">
          {summaryMetrics.map(([label, key]) => (
            <article className="admin-welcome-metric" key={key}>
              <span>{label}</span>
              <strong>{overview.metrics[key].toLocaleString()}</strong>
            </article>
          ))}
        </section>

        <div className="admin-welcome-lists">
          <section className="admin-welcome-list" aria-labelledby="admin-welcome-users">
            <h3 id="admin-welcome-users">Recent signups</h3>
            {overview.recentUsers.length ? (
              <ul>
                {overview.recentUsers.slice(0, 5).map((user) => (
                  <li key={user.id}>
                    <span><strong>{user.displayName || user.username}</strong><small>@{user.username}</small></span>
                    <time dateTime={user.createdAt}>{new Date(user.createdAt).toLocaleDateString()}</time>
                  </li>
                ))}
              </ul>
            ) : <p className="admin-welcome-empty">No accounts have been created yet.</p>}
          </section>
          <section className="admin-welcome-list" aria-labelledby="admin-welcome-tracks">
            <h3 id="admin-welcome-tracks">Most active tracks</h3>
            {overview.mostActiveTracks.length ? (
              <ul>
                {overview.mostActiveTracks.slice(0, 5).map((track) => (
                  <li key={track.id}>
                    <span><strong>{track.title}</strong><small>Learning activity</small></span>
                    <b>{track.activityCount.toLocaleString()}</b>
                  </li>
                ))}
              </ul>
            ) : <p className="admin-welcome-empty">No track activity has been recorded yet.</p>}
          </section>
        </div>

        <button className="admin-button admin-button-primary admin-welcome-continue" type="button" onClick={dismiss}>
          Continue to dashboard
        </button>
      </div>
    </dialog>
  );
}
