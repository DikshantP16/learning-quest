"use client";

import { useState } from "react";
import type { CSSProperties } from "react";

const demoModules = [
  { title: "HTML foundations", tasks: ["Map the page structure", "Add semantic landmarks", "Check keyboard navigation"] },
  { title: "CSS & responsive layout", tasks: ["Build a flexible grid", "Tune type and spacing", "Test small screens"] },
  { title: "Accessible interface", tasks: ["Label interactive controls", "Check focus visibility", "Review contrast"] },
];

const initialDone = [[true, true, false], [true, true, false], [true, false, false]];

export function LandingDemo() {
  const [selected, setSelected] = useState(0);
  const [completed, setCompleted] = useState(initialDone);
  const total = demoModules.reduce((sum, module) => sum + module.tasks.length, 0);
  const done = completed.reduce((sum, module) => sum + module.filter(Boolean).length, 0);
  const progress = Math.round(done / total * 100);

  function reset() {
    setSelected(0);
    setCompleted(initialDone.map((module) => [...module]));
  }

  function toggleTask(index: number) {
    setCompleted((current) => current.map((module, moduleIndex) =>
      moduleIndex === selected ? module.map((value, taskIndex) => taskIndex === index ? !value : value) : module,
    ));
  }

  return (
    <div className="quest-dashboard" aria-label="Interactive illustrative learning dashboard">
      <div className="dashboard-top">
        <div className="dashboard-window-dots" aria-hidden="true"><i /><i /><i /></div>
        <div className="dashboard-brand"><span className="mini-mark">✦</span>Learning Quest <span className="demo-pill">INTERACTIVE DEMO</span></div>
        <button className="demo-reset" type="button" onClick={reset}>Reset demo</button>
        <span className="dashboard-user"><span className="demo-avatar">A</span><span>Alex Morgan<br /><small>Sample learner</small></span></span>
      </div>
      <div className="dashboard-body">
        <aside className="demo-sidebar">
          <div className="demo-sidebar-label">MY LEARNING PATH</div><div className="demo-track-name"><span aria-hidden="true">▱</span><span>Frontend Foundations</span></div>
          <div className="demo-sidebar-label demo-sidebar-spaced">MODULES</div>
          <div className="demo-module-list">
            {demoModules.map((module, index) => <button key={module.title} className={`demo-module-select ${selected === index ? "is-active" : ""}`} type="button" onClick={() => setSelected(index)} aria-pressed={selected === index}><span className="demo-module-index">0{index + 1}</span><span className="demo-module-name">{module.title}</span><span className="demo-module-count">{completed[index].filter(Boolean).length}/3</span></button>)}
          </div>
          <div className="demo-sidebar-foot"><span className="demo-sidebar-icon">↗</span><span>Example progress<br /><small>Local preview only</small></span></div>
        </aside>
        <div className="demo-main">
          <div className="demo-main-head"><div><span className="demo-overline">ACTIVE QUEST · ILLUSTRATIVE</span><h2>Frontend Foundations</h2><p>A sample path from structure to polished interfaces.</p></div><span className="demo-status"><i /> In progress</span></div>
          <div className="demo-summary">
            <div className="demo-ring-wrap"><div className="demo-ring" role="img" aria-label={`Demo progress ${progress} percent complete`} style={{ "--ring-progress": `${progress * 3.6}deg` } as CSSProperties}><span>{progress}%</span></div></div>
            <div className="demo-summary-copy"><span>OVERALL COMPLETION</span><strong>{done} <small>/ {total} steps</small></strong><div className="demo-progress-bar"><span style={{ width: `${progress}%` }} /></div><small>Mark demo steps below to update this preview.</small></div>
            <div className="demo-next-card"><span className="demo-next-icon">◎</span><span>NEXT MILESTONE</span><strong>{demoModules[selected].title}</strong><small>Illustrative milestone</small></div>
          </div>
          <div className="demo-module-work"><div className="demo-work-head"><div><span className="demo-overline">CURRENT MODULE</span><h3>{demoModules[selected].title}</h3></div><span className="demo-module-chip">{completed[selected].filter(Boolean).length} / 3 complete</span></div>
            <div className="demo-task-list">{demoModules[selected].tasks.map((task, index) => <button key={task} className={`demo-task ${completed[selected][index] ? "is-done" : ""}`} type="button" onClick={() => toggleTask(index)} aria-pressed={completed[selected][index]}><span className="demo-task-check">{completed[selected][index] ? "✓" : ""}</span><span>{task}</span><span className="demo-task-state">{completed[selected][index] ? "Done" : "Next up"}</span></button>)}</div>
          </div>
          <div className="demo-dashboard-foot"><div className="demo-concept-chip"><span>✧</span><div><strong>XP & streaks</strong><small>Concept preview · not active</small></div></div><div className="demo-activity"><span className="demo-activity-title">ACTIVITY PREVIEW <small>illustrative only</small></span><div className="demo-bars" role="img" aria-label="Illustrative activity bars; study sessions are not tracked in this prototype">{[30, 48, 39, 72, 54, 88, 61].map((height, index) => <i key={index} style={{ "--bar-height": `${height}%` } as CSSProperties} />)}</div><div className="demo-days">{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div></div></div>
        </div>
      </div>
    </div>
  );
}
