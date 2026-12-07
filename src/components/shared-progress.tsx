import type { PublicShare } from "@/lib/types";
import { publicModulePositions } from "@/lib/learning-progress";
import { LearningJourneyGraph } from "./learning-journey-graph";

export function SharedProgress({ snapshot }: { snapshot: PublicShare }) {
  const challenges = snapshot.challenges || [];
  const moduleTasks = snapshot.modules.flatMap((module) => module.tasks);
  const allTasks = [...moduleTasks, ...challenges];
  const done = allTasks.filter((task) => task.done).length;
  const percent = allTasks.length ? Math.round(done / allTasks.length * 100) : 0;
  const completeModules = snapshot.modules.filter((module) => module.tasks.length > 0 && module.tasks.every((task) => task.done)).length;
  const date = new Date(snapshot.createdAt);
  const dateLabel = Number.isNaN(date.getTime()) ? "Recently" : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  const modulePositions = publicModulePositions(snapshot);
  const activeModule = percent === 100
    ? modulePositions[modulePositions.length - 1]
    : modulePositions.find((module) => module.topics.some((topic) => topic.status === "current"))
    || modulePositions.find((module) => module.percent > 0 && module.percent < 100)
    || modulePositions[0];
  const activeTopic = percent === 100
    ? activeModule?.topics[activeModule.topics.length - 1]?.title
    : activeModule?.topics.find((topic) => topic.status === "current")?.title
    || activeModule?.topics.find((topic) => topic.status === "completed")?.title
    || activeModule?.topics.find((topic) => topic.status === "upcoming")?.title
    || "No topic selected";
  const hasCurrentTopic = modulePositions.some((module) => module.topics.some((topic) => topic.status === "current"));
  const positionLabel = percent === 100 && allTasks.length
    ? "Final milestone"
    : hasCurrentTopic
      ? "Current position"
      : allTasks.length
        ? "Next position"
        : "Learning position";
  const topicsTotal = snapshot.modules.reduce((sum, module) => sum + module.topics.length, 0);
  const completedTopics = modulePositions.reduce((sum, module) => sum + module.topics.filter((topic) => topic.status === "completed").length, 0);

  return <div className="share-mode"><div className="main share-view">
    <header className="share-topbar"><div className="brand"><span className="brand-mark">✓</span><span>Learning Quest</span></div><span className="share-private-note">◈ Public snapshot <i /> No login needed</span></header>
    <div className="share-view-title"><div><div className="eyebrow">A LEARNING QUEST PROGRESS SNAPSHOT</div><h1>{snapshot.title}</h1><p className="share-subtitle">{snapshot.subtitle || snapshot.description || "A personal roadmap, one step at a time."}</p><div className="share-owner"><span className="share-owner-avatar">{snapshot.avatarUrl ? <img src={snapshot.avatarUrl} alt={`${snapshot.owner} profile`} /> : snapshot.owner.slice(0, 1).toUpperCase()}</span><span className="share-owner-copy"><span>Created by <strong>{snapshot.owner}</strong>{snapshot.username && <span> @{snapshot.username}</span>}</span><span className="share-date">Shared {dateLabel}</span></span></div></div><span className="share-status-chip">{percent === 100 && allTasks.length ? "TRACK COMPLETE" : percent ? "IN PROGRESS" : "JUST STARTED"}</span></div>
    <section className="hero share-hero"><div className="hero-copy"><div className="hero-kicker">YOUR JOURNEY AT A GLANCE</div><h2>{snapshot.description || "Every checked step is progress worth celebrating."}</h2><p>{positionLabel}: <strong>{activeModule?.title || "No module"}</strong>{activeModule ? <> · {positionLabel === "Final milestone" ? "Final topic" : positionLabel === "Next position" ? "Next topic" : "Current topic"}: <strong>{activeTopic}</strong></> : null}</p></div><div className="share-score"><div className="share-score-ring" style={{ "--score": `${percent}%` } as React.CSSProperties}><span>{percent}%</span></div><div className="share-score-caption">overall complete</div></div></section>
    <section className="share-insights" aria-label="Progress summary"><div className="share-insight"><span className="share-insight-icon">▱</span><div><strong>{completeModules}<span> / {snapshot.modules.length}</span></strong><small>Modules completed</small></div></div><div className="share-insight"><span className="share-insight-icon mint">✓</span><div><strong>{completedTopics}<span> / {topicsTotal}</span></strong><small>Topics completed</small></div></div><div className="share-insight"><span className="share-insight-icon violet">✧</span><div><strong>{done}<span> / {allTasks.length}</span></strong><small>Steps completed</small></div></div></section>
    <div className="share-section-head"><div><div className="eyebrow">THE LEARNING JOURNEY</div><h2>Commits, branches, and milestones</h2></div><span>{snapshot.modules.length} modules <i /> {topicsTotal} topics</span></div>
    <LearningJourneyGraph modules={modulePositions} questionsByModule={snapshot.modules.map((module) => module.questions)} challenges={snapshot.challenges} />
    <footer className="share-footer">Shared with Learning Quest <i /> Snapshot from {dateLabel} <i /> View-only by design</footer>
  </div></div>;
}
