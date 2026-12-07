import type { PublicShare } from "@/lib/types";
import { publicModulePositions } from "@/lib/learning-progress";
import { LearningJourneyGraph } from "./learning-journey-graph";

export function SharedProgress({ snapshot }: { snapshot: PublicShare }) {
  const moduleTasks = snapshot.modules.flatMap((module) => module.tasks);
  const done = moduleTasks.filter((task) => task.done).length;
  const percent = moduleTasks.length ? Math.round(done / moduleTasks.length * 100) : 0;
  const completeModules = snapshot.modules.filter((module) => module.tasks.length > 0 && module.tasks.every((task) => task.done)).length;
  const modulePositions = publicModulePositions(snapshot);
  const topicsTotal = snapshot.modules.reduce((sum, module) => sum + module.topics.length, 0);
  const completedTopics = modulePositions.reduce((sum, module) => sum + module.topics.filter((topic) => topic.status === "completed").length, 0);

  return (
    <div className="share-mode">
      <div className="share-view">
        <header className="share-topbar" aria-label="Learning Quest public share">
          <div className="brand"><span className="brand-mark">✓</span><span>Learning Quest</span></div>
          <span className="share-private-note">Shared learning journey</span>
        </header>

        <section className="share-profile-strip" aria-label="Track progress summary">
          <div className="share-profile">
            <span className="share-owner-avatar">
              {snapshot.avatarUrl ? <img src={snapshot.avatarUrl} alt="" /> : snapshot.owner.slice(0, 1).toUpperCase()}
            </span>
            <div className="share-profile-copy">
              {snapshot.owner && <strong>{snapshot.owner}</strong>}
              {snapshot.username && <span>@{snapshot.username}</span>}
              <h1>{snapshot.title}</h1>
            </div>
          </div>
          <div className="share-profile-progress">
            <div className="share-progress-heading"><span>Overall progress</span><strong>{percent}%</strong></div>
            <div className="share-progress-bar" role="progressbar" aria-label="Overall progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{ width: `${percent}%` }} /></div>
          </div>
          <div className="share-profile-metrics" aria-label="Track totals">
            <div><span>{completeModules}/{snapshot.modules.length}</span><small>Modules</small></div>
            <div><span>{completedTopics}/{topicsTotal}</span><small>Topics</small></div>
          </div>
        </section>

        <LearningJourneyGraph modules={modulePositions} />
      </div>
    </div>
  );
}
