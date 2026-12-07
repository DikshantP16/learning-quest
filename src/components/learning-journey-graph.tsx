"use client";

import { ChevronDown, ChevronUp, Crosshair, GitBranch } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { LearningModulePosition } from "@/lib/learning-progress";

type Props = {
  modules: LearningModulePosition[];
  questionsByModule?: string[][];
  challenges?: Array<{ title: string; done: boolean; type: string }>;
};

export function LearningJourneyGraph({ modules, questionsByModule = [], challenges = [] }: Props) {
  const focusModuleIndex = modules.findIndex((module) => module.topics.some((topic) => topic.status === "current"))
    ?? -1;
  const initialFocusIndex = focusModuleIndex >= 0
    ? focusModuleIndex
    : modules.every((module) => module.percent === 100 && module.total > 0)
      ? modules.length - 1
      : 0;
  const [expanded, setExpanded] = useState<Set<number>>(() => initialFocusIndex >= 0 ? new Set([initialFocusIndex]) : new Set());
  const [selected, setSelected] = useState<{ moduleIndex: number; topicIndex: number } | null>(null);
  const currentRef = useRef<HTMLButtonElement | null>(null);
  const moduleRefs = useRef<Array<HTMLDivElement | null>>([]);
  const allComplete = modules.length > 0 && modules.every((module) => module.percent === 100 && module.total > 0);
  const currentTarget = modules.flatMap((module) =>
    module.topics.map((topic, topicIndex) => ({ moduleIndex: module.index, topicIndex, topic })),
  ).find(({ topic }) => topic.status === "current");
  const fallbackTarget = allComplete
    ? (() => {
        const finalModule = modules[modules.length - 1];
        return finalModule ? { moduleIndex: finalModule.index, topicIndex: Math.max(0, finalModule.topics.length - 1) } : null;
      })()
    : modules[0]?.topics.length
      ? { moduleIndex: modules[0].index, topicIndex: 0 }
      : null;
  const focusTarget = currentTarget
    ? { moduleIndex: currentTarget.moduleIndex, topicIndex: currentTarget.topicIndex }
    : fallbackTarget;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      currentRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [modules]);

  function toggleModule(index: number) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function scrollToModule(index: number) {
    moduleRefs.current[index]?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  return (
    <section className="journey-section" aria-label="Learning journey graph">
      <div className="journey-toolbar">
        <div className="journey-legend" aria-label="Graph legend">
          <span><i className="legend-dot completed" />Completed</span>
          <span><i className="legend-dot current" />Learning now</span>
          <span><i className="legend-dot upcoming" />Upcoming</span>
        </div>
        <button className="journey-current-button" type="button" disabled={modules.length === 0} onClick={() => currentRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })}>
          <Crosshair />Focus current
        </button>
      </div>
      {modules.length > 1 && <nav className="journey-jump" aria-label="Jump to module">
        {modules.map((module, index) => <button type="button" key={module.title + index} onClick={() => scrollToModule(index)}>M{String(index + 1).padStart(2, "0")}<span>{module.title}</span></button>)}
      </nav>}

      {modules.length ? <div className="journey-graph">
        {modules.map((module, moduleIndex) => {
          const isExpanded = expanded.has(moduleIndex);
          const isActive = module.topics.some((topic) => topic.status === "current");
          const isComplete = module.percent === 100 && module.total > 0;
          return (
            <div className={`journey-module ${isActive ? "active" : ""} ${isComplete ? "complete" : ""}`} key={`${module.title}-${moduleIndex}`} ref={(element) => { moduleRefs.current[moduleIndex] = element; }}>
              <header className="journey-module-header">
                <button type="button" className="journey-module-toggle" aria-expanded={isExpanded} onClick={() => toggleModule(moduleIndex)}>
                  <span className="journey-module-index">{String(moduleIndex + 1).padStart(2, "0")}</span>
                  <span className="journey-module-copy"><strong>{module.title}</strong><small>{module.completed} of {module.total} steps · {module.percent}%</small></span>
                  <span className="journey-module-progress"><i style={{ width: `${module.percent}%` }} /></span>
                  {isExpanded ? <ChevronUp /> : <ChevronDown />}
                </button>
              </header>
              {isExpanded && <div className="journey-path">
                {module.topics.length ? module.topics.map((topic, topicIndex) => {
                  const isSelected = selected?.moduleIndex === moduleIndex && selected.topicIndex === topicIndex;
                  const questions = questionsByModule[moduleIndex] || [];
                  return (
                    <div className={`journey-node-row ${topic.status}`} key={`${topic.title}-${topicIndex}`}>
                      <div className="journey-node-column" aria-hidden="true"><span className="journey-branch"><GitBranch /></span><span className="journey-node" /></div>
                      <button
                        type="button"
                        ref={focusTarget?.moduleIndex === moduleIndex && focusTarget.topicIndex === topicIndex ? currentRef : undefined}
                        className={`journey-node-card ${topic.status} ${isSelected ? "selected" : ""}`}
                        onClick={() => setSelected(isSelected ? null : { moduleIndex, topicIndex })}
                        aria-expanded={isSelected}
                      >
                        <span className="journey-node-meta">{topic.status === "completed" ? "COMPLETED" : topic.status === "current" ? "CURRENT POSITION" : "UPCOMING"} · TOPIC {topicIndex + 1}</span>
                        <strong>{topic.title}</strong>
                        {topic.status === "current" && <span className="journey-node-head"><i />Active HEAD</span>}
                      </button>
                      {isSelected && <aside className="journey-node-detail" aria-label={`Details for ${topic.title}`}>
                        <span>Status</span><strong>{topic.status === "completed" ? "Completed" : topic.status === "current" ? "Currently learning" : "Upcoming"}</strong>
                        {questions.length > 0 && <><span>Review prompts</span><ul>{questions.slice(0, 4).map((question) => <li key={question}>{question}</li>)}</ul></>}
                      </aside>}
                    </div>
                  );
                }) : <div className="journey-empty">No topics have been added to this module yet.</div>}
              </div>}
            </div>
          );
        })}
      </div> : <div className="journey-empty-large"><strong>No learning path yet</strong><p>This snapshot has no modules or topics to map.</p></div>}
      {challenges.length > 0 && <section className="journey-challenges" aria-label="Applied challenges">
        <div className="journey-challenges-heading"><span>APPLIED PRACTICE</span><strong>{challenges.filter((challenge) => challenge.done).length} of {challenges.length} completed</strong></div>
        <div className="journey-challenge-list">
          {challenges.map((challenge, index) => <div className={`journey-challenge-node ${challenge.done ? "completed" : "upcoming"}`} key={`${challenge.title}-${index}`}>
            <span className="journey-challenge-node-dot" aria-hidden="true" />
            <div><small>{challenge.type || "Challenge"} · {challenge.done ? "COMPLETED" : "UPCOMING"}</small><strong>{challenge.title}</strong></div>
          </div>)}
        </div>
      </section>}
    </section>
  );
}
