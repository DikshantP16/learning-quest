import { describe, expect, it } from "vitest";
import { orderLearningModules, publicModulePositions, publicShareProgress, trackModulePositions } from "./learning-progress";
import type { PublicShare, TrackContent } from "./types";

describe("learning progress graph mapping", () => {
  it("uses tracked steps for progress and does not infer completion from untracked topics", () => {
    const snapshot: PublicShare = {
      version: 1,
      title: "Frontend",
      subtitle: "",
      description: "",
      owner: "Learner",
      username: "learner",
      avatarUrl: null,
      createdAt: "2026-12-07T00:00:00Z",
      modules: [
        {
          title: "HTML",
          topics: ["Semantics", "Forms", "Accessibility", "Deployment"],
          questions: [],
          tasks: [
            { title: "Build a page", done: true, completedAt: "2026-11-26T14:00:00.000Z" },
            { title: "Create a form", done: false },
            { title: "Check accessibility", done: false },
          ],
        },
        {
          title: "CSS",
          topics: ["Selectors", "Grid"],
          questions: [],
          tasks: [{ title: "Style a page", done: true }, { title: "Build a grid", done: false }],
        },
      ],
      challenges: [
        { title: "Ship a project", done: true, type: "Project" },
        { title: "Present the project", done: false, type: "Presentation" },
      ],
    };

    expect(publicShareProgress(snapshot)).toEqual({ completed: 3, total: 7, percent: 43 });
    const positions = publicModulePositions(snapshot);
    expect(positions[0]).toMatchObject({ completed: 1, total: 3, percent: 33 });
    expect(positions[0].nodes.map((node) => node.title)).toEqual(["Build a page", "Create a form", "Check accessibility"]);
    expect(positions[0].nodes.map((node) => node.status)).toEqual(["completed", "current", "upcoming"]);
    expect(positions[0].nodes.map((node) => node.completedAt)).toEqual(["2026-11-26T14:00:00.000Z", null, null]);
    expect(positions[1].nodes.map((node) => node.status)).toEqual(["completed", "upcoming"]);
  });

  it("keeps module order chronological even when progress states differ", () => {
    const snapshot: PublicShare = {
      version: 1,
      title: "Python",
      subtitle: "",
      description: "",
      owner: "Learner",
      username: "learner",
      avatarUrl: null,
      createdAt: "2026-12-07T00:00:00Z",
      modules: [
        { title: "01", topics: [], questions: [], tasks: [{ title: "Done 1", done: true }] },
        { title: "02", topics: [], questions: [], tasks: [{ title: "Done 2", done: true }] },
        { title: "03", topics: [], questions: [], tasks: [{ title: "Done 3", done: true }] },
        { title: "04", topics: [], questions: [], tasks: [{ title: "Done 4", done: true }, { title: "Current", done: false }] },
        { title: "05", topics: [], questions: [], tasks: [{ title: "Next", done: false }] },
      ],
      challenges: [],
    };

    const positions = publicModulePositions(snapshot);
    expect(orderLearningModules([...positions].reverse()).map((module) => module.index)).toEqual([0, 1, 2, 3, 4]);
    expect(positions[3].nodes.map((node) => node.status)).toEqual(["completed", "current"]);
  });

  it("does not invent an active step for modules with no trackable tasks", () => {
    const track: TrackContent = {
      id: "track",
      title: "Empty",
      subtitle: "",
      description: "",
      modules: [{
        id: "module",
        title: "Planning",
        topics: ["Plan the project"],
        questions: [],
        tasks: [],
      }],
      challenges: [],
      rewards: [],
    };
    const positions = trackModulePositions(track);
    expect(positions[0].nodes).toEqual([]);
  });

  it("keeps an untouched track on upcoming rather than falsely marking it active", () => {
    const snapshot: PublicShare = {
      version: 1,
      title: "Not started",
      subtitle: "",
      description: "",
      owner: "Learner",
      username: "learner",
      avatarUrl: null,
      createdAt: "2026-12-07T00:00:00Z",
      modules: [{
        title: "Basics",
        topics: ["First topic"],
        questions: [],
        tasks: [{ title: "Read basics", done: false }],
      }],
      challenges: [],
    };
    const positions = publicModulePositions(snapshot);
    expect(positions[0].nodes.map((node) => node.status)).toEqual(["upcoming"]);
    expect(positions[0].nodes[0].completedAt).toBeNull();
  });

  it("keeps a fully completed track complete without inventing a current step", () => {
    const snapshot: PublicShare = {
      version: 1,
      title: "Complete",
      subtitle: "",
      description: "",
      owner: "Learner",
      username: "learner",
      avatarUrl: null,
      createdAt: "2026-12-07T00:00:00Z",
      modules: [{
        title: "Basics",
        topics: ["Read", "Practice"],
        questions: [],
        tasks: [{ title: "Read", done: true }, { title: "Practice", done: true }],
      }],
      challenges: [],
    };

    const positions = publicModulePositions(snapshot);
    expect(positions[0]).toMatchObject({ completed: 2, total: 2, percent: 100 });
    expect(positions[0].nodes.map((node) => node.status)).toEqual(["completed", "completed"]);
    expect(positions[0].nodes.every((node) => node.completedAt === null)).toBe(true);
  });

  it("uses the first incomplete tracked step as current even if completion records are out of sequence", () => {
    const snapshot: PublicShare = {
      version: 1,
      title: "Mixed progress",
      subtitle: "",
      description: "",
      owner: "Learner",
      username: "learner",
      avatarUrl: null,
      createdAt: "2026-12-07T00:00:00Z",
      modules: [{
        title: "Basics",
        topics: ["Plan", "Build", "Review", "Ship"],
        questions: [],
        tasks: [
          { title: "Plan", done: false },
          { title: "Build", done: true },
          { title: "Review", done: false },
          { title: "Ship", done: true },
        ],
      }],
      challenges: [],
    };

    const positions = publicModulePositions(snapshot);
    expect(positions[0].nodes.map((node) => node.status)).toEqual(["current", "completed", "upcoming", "completed"]);
    expect(positions[0].nodes[1].completedAt).toBeNull();
    expect(positions[0].nodes[3].completedAt).toBeNull();
  });

  it("maps a current module near the end of a long track without changing sequence", () => {
    const snapshot: PublicShare = {
      version: 1,
      title: "Large track",
      subtitle: "",
      description: "",
      owner: "Learner",
      username: "learner",
      avatarUrl: null,
      createdAt: "2026-12-07T00:00:00Z",
      modules: Array.from({ length: 8 }, (_, moduleIndex) => ({
        title: `Module ${moduleIndex + 1}`,
        topics: [],
        questions: [],
        tasks: moduleIndex < 7
          ? [{ title: `Completed step ${moduleIndex + 1}`, done: true }]
          : [{ title: "Completed step", done: true }, { title: "Current step", done: false }, { title: "Upcoming step", done: false }],
      })),
      challenges: [],
    };

    const positions = publicModulePositions(snapshot);
    expect(positions.map((module) => module.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(positions[7].nodes.map((node) => node.status)).toEqual(["completed", "current", "upcoming"]);
  });
});
