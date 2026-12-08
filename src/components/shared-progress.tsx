"use client";

import { useEffect, useRef, useState } from "react";
import type { PublicShare } from "@/lib/types";
import { parsePublicShare } from "@/lib/public-share";
import { publicModulePositions, publicShareProgress } from "@/lib/learning-progress";
import { LearningJourneyGraph } from "./learning-journey-graph";
import { BookOpen, CircleCheck, Layers3, Link2 } from "lucide-react";

const SYNC_INTERVAL = 5_000;

export function SharedProgress({ snapshot: initialSnapshot, token }: { snapshot: PublicShare; token?: string }) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [syncStatus, setSyncStatus] = useState<"live" | "reconnecting">("live");
  const [recentUpdate, setRecentUpdate] = useState(false);
  const currentSnapshot = useRef(initialSnapshot);

  useEffect(() => {
    if (!token) return;
    let active = true;
    let refreshing = false;
    let timer: ReturnType<typeof setTimeout>;
    let updateTimer: ReturnType<typeof setTimeout>;
    let controller: AbortController | undefined;

    const refresh = async () => {
      if (!active) return;
      if (document.visibilityState === "hidden") {
        timer = setTimeout(refresh, SYNC_INTERVAL);
        return;
      }
      if (refreshing) return;
      refreshing = true;
      controller = new AbortController();

      try {
        const response = await fetch(`/api/share/${encodeURIComponent(token)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Live progress refresh failed.");
        const payload: unknown = await response.json();
        const nextSnapshot = parsePublicShare(payload);
        if (!nextSnapshot) throw new Error("Live progress returned invalid data.");
        if (!active) return;

        if (JSON.stringify(currentSnapshot.current) !== JSON.stringify(nextSnapshot)) {
          currentSnapshot.current = nextSnapshot;
          setSnapshot(nextSnapshot);
          setRecentUpdate(true);
          clearTimeout(updateTimer);
          updateTimer = setTimeout(() => setRecentUpdate(false), 1_600);
        }
        setSyncStatus("live");
      } catch (error) {
        if (active && !(error instanceof DOMException && error.name === "AbortError")) {
          setSyncStatus("reconnecting");
        }
      } finally {
        refreshing = false;
        if (active) timer = setTimeout(refresh, SYNC_INTERVAL);
      }
    };

    const resumeSync = () => {
      if (document.visibilityState !== "hidden") {
        clearTimeout(timer);
        void refresh();
      }
    };

    void refresh();
    document.addEventListener("visibilitychange", resumeSync);
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(updateTimer);
      controller?.abort();
      document.removeEventListener("visibilitychange", resumeSync);
    };
  }, [token]);

  const { completed, total, percent } = publicShareProgress(snapshot);
  const completedChallenges = snapshot.challenges.filter((challenge) => challenge.done).length;
  const completeModules = snapshot.modules.filter((module) => module.tasks.length > 0 && module.tasks.every((task) => task.done)).length;
  const modulePositions = publicModulePositions(snapshot);

  return (
    <div className="share-mode">
      <div className={`share-view${recentUpdate ? " is-live-update" : ""}`}>
        <header className="share-topbar" aria-label="Learning Quest public share">
          <div className="brand"><span className="brand-mark"><BookOpen aria-hidden="true" /></span><span>Learning Quest</span></div>
          {token ? (
            <div className="share-topbar-status">
              <span className="share-private-note"><Link2 aria-hidden="true" /><span>Shared Learning Journey</span></span>
              <span className={`share-live-status${syncStatus === "reconnecting" ? " reconnecting" : ""}`} role="status" aria-live="polite">
                <i aria-hidden="true" />{syncStatus === "reconnecting" ? "Reconnecting…" : recentUpdate ? "Just updated" : "Live"}
              </span>
            </div>
          ) : <span className="share-private-note"><Link2 aria-hidden="true" /><span>Shared Learning Journey</span></span>}
        </header>

        <section className="share-profile-strip" aria-label="Track progress summary">
          <div className="share-profile">
            <span className="share-owner-avatar">
              {snapshot.avatarUrl ? <img src={snapshot.avatarUrl} alt="" /> : snapshot.owner.slice(0, 1).toUpperCase()}
            </span>
            <div className="share-profile-copy">
              <strong>{snapshot.owner}</strong>
              <h1>{snapshot.title}</h1>
              {snapshot.username && <span>@{snapshot.username}</span>}
            </div>
          </div>
          <div className="share-profile-progress">
            <div className="share-progress-heading"><span>Overall Progress</span><strong>{percent}%</strong></div>
            <div className="share-progress-bar" role="progressbar" aria-label="Overall progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{ width: `${percent}%` }} /></div>
          </div>
          <div className="share-profile-metrics" aria-label="Track totals">
            <div><Layers3 aria-hidden="true" /><span>{completeModules} / {snapshot.modules.length}<small>Modules</small></span></div>
            <div><CircleCheck aria-hidden="true" /><span>{completed} / {total}<small>{snapshot.challenges.length ? "Steps & challenges" : "Steps"}</small></span></div>
          </div>
        </section>

        <LearningJourneyGraph modules={modulePositions} />
        {snapshot.challenges.length > 0 && (
          <section className="journey-challenges" aria-label="Track challenges">
            <div className="journey-challenges-heading">
              <span>CHALLENGES</span>
              <strong>{completedChallenges} / {snapshot.challenges.length} complete</strong>
            </div>
            <div className="journey-challenge-list">
              {snapshot.challenges.map((challenge, index) => (
                <div className={`journey-challenge-node${challenge.done ? " completed" : ""}`} key={`${challenge.title}-${index}`}>
                  <span className="journey-challenge-node-dot" aria-hidden="true" />
                  <span>
                    <small>{challenge.type || "Challenge"} · {challenge.done ? "Completed" : "Upcoming"}</small>
                    <strong>{challenge.title}</strong>
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
