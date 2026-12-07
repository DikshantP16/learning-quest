"use client";

import { ChevronDown, ChevronUp, Check, Play } from "lucide-react";
import { useState } from "react";
import type { LearningModulePosition } from "@/lib/learning-progress";

type Props = {
  modules: LearningModulePosition[];
};

export function LearningJourneyGraph({ modules }: Props) {
  const activeModule = modules.find((module) => module.topics.some((topic) => topic.status === "current"))
    || modules.find((module) => module.percent > 0 && module.percent < 100);
  const completedModules = modules.filter((module) => module.percent === 100 && module.total > 0 && module.index !== activeModule?.index);
  const upcomingModules = modules.filter((module) => module.percent < 100 && module.index !== activeModule?.index);
  const orderedModules = [
    ...(activeModule ? [activeModule] : []),
    ...completedModules.sort((a, b) => a.index - b.index),
    ...upcomingModules.sort((a, b) => a.index - b.index),
  ];
  const [expanded, setExpanded] = useState<Set<number>>(() => activeModule ? new Set([activeModule.index]) : new Set());

  function toggleModule(index: number) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <section className="journey-section" aria-label="Learning journey graph">
      {modules.length ? <div className="journey-graph">
        {orderedModules.map((module) => {
          const moduleIndex = module.index;
          const isExpanded = expanded.has(moduleIndex);
          const isActive = module.index === activeModule?.index;
          const isComplete = module.percent === 100 && module.total > 0;
          return (
            <div className={`journey-module-item ${isActive ? "active" : ""} ${isComplete ? "complete" : ""}`} key={`${module.title}-${moduleIndex}`}>
              <span className={`journey-module-node ${isActive ? "active" : isComplete ? "complete" : "upcoming"}`} aria-hidden="true">
                {isActive ? <Play /> : isComplete ? <Check /> : null}
              </span>
              <div className={`journey-module ${isActive ? "active" : ""} ${isComplete ? "complete" : ""}`}>
                <header className="journey-module-header">
                  <button type="button" className="journey-module-toggle" aria-expanded={isExpanded} onClick={() => toggleModule(moduleIndex)}>
                    <span className="journey-module-index">{String(moduleIndex + 1).padStart(2, "0")}</span>
                    <span className="journey-module-copy">
                      <strong>{module.title}</strong>
                      <small>{module.completed} / {module.topics.length} Topics</small>
                    </span>
                    <span className="journey-module-count">{module.completed} / {module.topics.length} Topics</span>
                    <span className="journey-module-progress"><i style={{ width: `${module.percent}%` }} /></span>
                    <span className="journey-module-percent">{module.percent}%</span>
                    <span className={`journey-status ${isActive ? "current" : isComplete ? "completed" : "upcoming"}`}>
                      {isActive ? "IN PROGRESS" : isComplete ? "COMPLETED" : "UP NEXT"}
                    </span>
                    {isExpanded ? <ChevronUp /> : <ChevronDown />}
                  </button>
                </header>
                {isExpanded && <div className="journey-path">
                  {module.topics.length ? module.topics.map((topic, topicIndex) => {
                    const date = topic.completedAt ? new Date(topic.completedAt) : null;
                    const completedDate = date && !Number.isNaN(date.getTime())
                      ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date)
                      : null;
                    return (
                      <div className={`journey-node-row ${topic.status}`} key={`${topic.title}-${topicIndex}`}>
                        <span className="journey-node-column" aria-hidden="true">
                          {topic.status === "completed"
                            ? <span className="journey-node completed"><Check /></span>
                            : <span className={`journey-node ${topic.status}`} />}
                        </span>
                        <div className={`journey-node-card ${topic.status}`}>
                          <strong>{topic.title}</strong>
                          {completedDate && <time dateTime={topic.completedAt || undefined}>{completedDate}<Check aria-hidden="true" /></time>}
                          {topic.status === "current" && <span className="journey-current-label">CURRENT</span>}
                        </div>
                      </div>
                    );
                  }) : <div className="journey-empty">No topics have been added to this module yet.</div>}
                </div>}
              </div>
            </div>
          );
        })}
      </div> : <div className="journey-empty-large"><strong>No learning path yet</strong><p>This snapshot has no modules or topics to map.</p></div>}
    </section>
  );
}
