"use client";

import { Check, ChevronDown, ChevronUp, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { orderLearningModules, type LearningModulePosition, type LearningNodeStatus } from "@/lib/learning-progress";

type Props = {
  modules: LearningModulePosition[];
};

type ConnectorSegment = {
  key: string;
  path: string;
  state: LearningNodeStatus;
  order: number;
  kind: "module" | "topic";
};

type ConnectorTrack = {
  key: string;
  path: string;
  kind: "module" | "topic";
};

type ConnectorPoint = {
  x: number;
  y: number;
  state: LearningNodeStatus;
  key: string;
};

type ConnectorGeometry = {
  width: number;
  height: number;
  tracks: ConnectorTrack[];
  signature: string;
  segments: ConnectorSegment[];
};

const emptyConnectorGeometry: ConnectorGeometry = {
  width: 0,
  height: 0,
  tracks: [],
  signature: "",
  segments: [],
};

function connectorState(from: LearningNodeStatus, to: LearningNodeStatus): LearningNodeStatus {
  if (to === "current") return "current";
  if (from === "completed" && to === "completed") return "completed";
  return "upcoming";
}

function connectorGroup(groupKey: string, kind: ConnectorTrack["kind"], points: ConnectorPoint[]) {
  if (points.length < 2) return { track: null, segments: [] as ConnectorSegment[] };
  const track: ConnectorTrack = {
    key: groupKey,
    kind,
    path: `M ${points[0].x} ${points[0].y} ${points.slice(1).map((point) => `L ${point.x} ${point.y}`).join(" ")}`,
  };
  const segments = points.slice(1).map((point, index): ConnectorSegment => {
    const previous = points[index];
    return {
      key: `${previous.key}-${point.key}`,
      path: `M ${previous.x} ${previous.y} L ${point.x} ${point.y}`,
      state: connectorState(previous.state, point.state),
      order: index,
      kind,
    };
  });
  return { track, segments };
}

function completedDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function LearningJourneyGraph({ modules }: Props) {
  const orderedModules = orderLearningModules(modules);
  const activeModule = orderedModules.find((module) => module.nodes.some((node) => node.status === "current"))
    || orderedModules.find((module) => module.percent > 0 && module.percent < 100);
  const activeModuleIndex = activeModule?.index;
  const statusSignature = orderedModules
    .map((module) => `${module.index}:${module.nodes.map((node) => node.status).join(",")}`)
    .join("|");
  const [expanded, setExpanded] = useState<Set<number>>(() => {
    const initialModule = activeModule ?? orderedModules[0];
    return initialModule ? new Set([initialModule.index]) : new Set();
  });
  const [visibleModules, setVisibleModules] = useState<Set<number>>(new Set());
  const [graphInView, setGraphInView] = useState(false);
  const [connectors, setConnectors] = useState(emptyConnectorGeometry);
  const graphRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const currentHeader = graphRef.current?.querySelector<HTMLElement>("[data-current-module='true'] .journey-module-toggle");
    if (!currentHeader) return;
    const bounds = currentHeader.getBoundingClientRect();
    if (bounds.top >= 0 && bounds.bottom <= window.innerHeight) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    currentHeader.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  }, [activeModule?.index]);

  useEffect(() => {
    if (activeModuleIndex === undefined) return;
    const frame = requestAnimationFrame(() => {
      setExpanded((current) => current.has(activeModuleIndex)
        ? current
        : new Set(current).add(activeModuleIndex));
    });
    return () => cancelAnimationFrame(frame);
  }, [activeModuleIndex]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;

    let frame = 0;
    const measure = () => {
      frame = 0;
      const bounds = graph.getBoundingClientRect();
      const readPoints = (nodes: HTMLElement[], keyPrefix: string, stateAttribute: string): ConnectorPoint[] => nodes
        .map((node, index): ConnectorPoint | null => {
          const rect = node.getBoundingClientRect();
          const state = node.dataset[stateAttribute];
          if (rect.width === 0 || rect.height === 0 || (state !== "completed" && state !== "current" && state !== "upcoming")) {
            return null;
          }
          return {
            x: rect.left - bounds.left + rect.width / 2,
            y: rect.top - bounds.top + rect.height / 2,
            state,
            key: node.dataset.topicKey
              ?? (node.dataset.moduleIndex !== undefined ? `${keyPrefix}-${node.dataset.moduleIndex}` : `${keyPrefix}-${index}`),
          };
        })
        .filter((point): point is ConnectorPoint => point !== null);
      const modulePoints = readPoints(
        Array.from(graph.querySelectorAll<HTMLElement>("[data-module-node]")),
        "module",
        "moduleState",
      );
      const moduleGeometry = connectorGroup("modules", "module", modulePoints);
      const topicGroups = Array.from(graph.querySelectorAll<HTMLElement>(".journey-path-shell.is-expanded"));
      const topicGeometries = topicGroups.map((panel, index) => {
        const moduleIndex = panel.closest<HTMLElement>("[data-module-index]")?.dataset.moduleIndex ?? String(index);
        const points = readPoints(
          Array.from(panel.querySelectorAll<HTMLElement>("[data-topic-node]")),
          `topic-${moduleIndex}`,
          "topicState",
        );
        return connectorGroup(`topics-${moduleIndex}`, "topic", points);
      });
      const tracks = [moduleGeometry.track, ...topicGeometries.map((geometry) => geometry.track)]
        .filter((track): track is ConnectorTrack => track !== null);
      const segments = [...moduleGeometry.segments, ...topicGeometries.flatMap((geometry) => geometry.segments)]
        .map((segment, index) => ({ ...segment, order: index }));
      const width = graph.clientWidth;
      const height = graph.clientHeight;
      const signature = `${width}|${height}|${tracks.map((track) => track.path).join("|")}|${segments.map((segment) => `${segment.key}:${segment.state}`).join("|")}`;

      setConnectors((current) => current.signature === signature
        ? current
        : { width, height, tracks, signature, segments });
    };
    const scheduleMeasure = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    scheduleMeasure();
    window.addEventListener("resize", scheduleMeasure);
    graph.addEventListener("transitionend", scheduleMeasure);
    if (typeof ResizeObserver === "undefined") {
      return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("resize", scheduleMeasure);
        graph.removeEventListener("transitionend", scheduleMeasure);
      };
    }

    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(graph);
    graph.querySelectorAll(
      ".journey-module-item, .journey-path-shell, [data-module-node], [data-topic-node]",
    ).forEach((item) => observer.observe(item));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", scheduleMeasure);
      graph.removeEventListener("transitionend", scheduleMeasure);
    };
  }, [expanded, orderedModules.length, statusSignature]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    if (!("IntersectionObserver" in window)) {
      const frame = requestAnimationFrame(() => setGraphInView(true));
      return () => cancelAnimationFrame(frame);
    }

    const graphObserver = new IntersectionObserver(
      ([entry]) => setGraphInView(entry.isIntersecting),
      { threshold: 0.01 },
    );
    graphObserver.observe(graph);

    const moduleObserver = new IntersectionObserver((entries) => {
      setVisibleModules((current) => {
        let next = current;
        for (const entry of entries) {
          if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue;
          const index = Number(entry.target.dataset.moduleIndex);
          if (!Number.isInteger(index) || next.has(index)) continue;
          if (next === current) next = new Set(current);
          next.add(index);
        }
        return next;
      });
    }, { rootMargin: "0px 0px -6% 0px" });

    graph.querySelectorAll(".journey-module-item").forEach((item) => moduleObserver.observe(item));
    return () => {
      graphObserver.disconnect();
      moduleObserver.disconnect();
    };
  }, [orderedModules.length]);

  function toggleModule(index: number) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <section className="journey-section" aria-label="Learning journey timeline">
      {orderedModules.length ? (
        <div ref={graphRef} className={`journey-graph${graphInView ? " is-in-view" : ""}`}>
          <svg
            className="journey-connectors"
            aria-hidden="true"
            focusable="false"
            width={Math.max(connectors.width, 1)}
            height={Math.max(connectors.height, 1)}
            viewBox={`0 0 ${Math.max(connectors.width, 1)} ${Math.max(connectors.height, 1)}`}
            preserveAspectRatio="none"
          >
            {connectors.tracks.map((track) => (
              <path key={track.key} className={`journey-connector-track ${track.kind}`} d={track.path} />
            ))}
            {connectors.segments.map((segment) => (
              <g key={segment.key}>
                <path
                  className={`journey-connector-segment ${segment.kind} ${segment.state}`}
                  d={segment.path}
                  pathLength="1"
                  style={{ "--segment-order": segment.order } as CSSProperties}
                />
                {segment.state === "current" && (
                  <path className="journey-connector-signal" d={segment.path} pathLength="1" />
                )}
              </g>
            ))}
          </svg>
          {orderedModules.map((module, moduleOrder) => {
            const isExpanded = expanded.has(module.index);
            const isActive = module.index === activeModule?.index;
            const isComplete = module.total > 0 && module.completed === module.total;
            const moduleState: LearningNodeStatus = isActive ? "current" : isComplete ? "completed" : "upcoming";
            const moduleStyle = { "--module-order": moduleOrder } as CSSProperties;

            return (
              <article
                className={`journey-module-item${isActive ? " active" : ""}${isComplete ? " complete" : ""}${visibleModules.has(module.index) ? " is-visible" : ""}`}
                data-module-index={module.index}
                data-current-module={isActive ? "true" : undefined}
                key={module.index}
                style={moduleStyle}
              >
                <span
                  className={`journey-module-node ${moduleState}`}
                  aria-hidden="true"
                  data-module-node
                  data-module-index={module.index}
                  data-module-state={moduleState}
                >
                  {isActive ? <Play /> : isComplete ? <Check /> : null}
                </span>
                <div className={`journey-module ${isActive ? "active" : ""}${isComplete ? " complete" : ""}`}>
                  <header className="journey-module-header">
                    <button
                      type="button"
                      className="journey-module-toggle"
                      aria-expanded={isExpanded}
                      aria-current={isActive ? "step" : undefined}
                      onClick={() => toggleModule(module.index)}
                    >
                      <span className="journey-module-index">{String(module.index + 1).padStart(2, "0")}</span>
                      <span className="journey-module-copy">
                        <strong>{module.title}</strong>
                        <small>{module.completed} / {module.total} Steps</small>
                      </span>
                      <span className="journey-module-count">{module.completed} / {module.total} Steps</span>
                      <span className="journey-module-progress" aria-hidden="true">
                        <i style={{ width: `${module.percent}%` }} />
                      </span>
                      <span className="journey-module-percent">{module.percent}%</span>
                      <span className={`journey-status ${isActive ? "current" : isComplete ? "completed" : "upcoming"}`}>
                        {isActive ? "IN PROGRESS" : isComplete ? "COMPLETED" : "UP NEXT"}
                      </span>
                      {isExpanded ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
                    </button>
                  </header>
                  <div className={`journey-path-shell${isExpanded ? " is-expanded" : ""}`} aria-hidden={!isExpanded}>
                    <div className="journey-path">
                      {module.nodes.length ? module.nodes.map((node, topicOrder) => {
                        const date = node.status === "completed" ? completedDate(node.completedAt) : null;
                        const statusText = node.status === "completed"
                          ? date ? `Completed ${date}` : "Completed; date unavailable"
                          : node.status === "current" ? "Current step" : "Upcoming";
                        return (
                          <div
                            className={`journey-node-row ${node.status}`}
                            key={`${node.title}-${topicOrder}`}
                            style={{ "--topic-order": topicOrder } as CSSProperties}
                            title={`${node.title} · ${statusText}`}
                            aria-label={`${node.title}. ${statusText}.`}
                          >
                            <span className="journey-node-column" aria-hidden="true">
                              {node.status === "completed"
                                ? <span className="journey-node completed" data-topic-node data-topic-key={`topic-${module.index}-${topicOrder}`} data-topic-state={node.status}><Check /></span>
                                : <span className={`journey-node ${node.status}`} data-topic-node data-topic-key={`topic-${module.index}-${topicOrder}`} data-topic-state={node.status} />}
                            </span>
                            <div className={`journey-node-card ${node.status}`}>
                              <strong>{node.title}</strong>
                              {date && <time dateTime={node.completedAt ?? undefined}>{date}</time>}
                              {node.status === "current" && <span className="journey-current-label">CURRENT</span>}
                            </div>
                          </div>
                        );
                      }) : <div className="journey-empty">No tracked steps are recorded for this module.</div>}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="journey-empty-large">
          <strong>No learning path yet</strong>
          <p>This snapshot has no modules or topics to map.</p>
        </div>
      )}
    </section>
  );
}
