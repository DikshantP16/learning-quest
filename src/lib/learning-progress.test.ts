import { describe, expect, it } from "vitest";
import { publicModulePositions, trackModulePositions } from "./learning-progress";
import type { PublicShare, TrackContent } from "./types";

describe("learning progress graph mapping", () => {
  it("marks the first incomplete topic as current and preserves completed/upcoming states", () => {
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
          topics: ["Semantics", "Forms"],
          questions: [],
          tasks: [
            { title: "Build a page", done: true, completedAt: "2026-11-26T14:00:00.000Z" },
            { title: "Create a form", done: true },
          ],
        },
        {
          title: "CSS",
          topics: ["Selectors", "Grid"],
          questions: [],
          tasks: [{ title: "Style a page", done: true }, { title: "Build a grid", done: false }],
        },
      ],
      challenges: [],
    };

    const positions = publicModulePositions(snapshot);
    expect(positions[0].topics.map((topic) => topic.status)).toEqual(["completed", "completed"]);
    expect(positions[0].topics.map((topic) => topic.completedAt)).toEqual(["2026-11-26T14:00:00.000Z", undefined]);
    expect(positions[1].topics.map((topic) => topic.status)).toEqual(["completed", "current"]);
  });

  it("does not invent an active topic for modules with no trackable tasks", () => {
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
    expect(positions[0].topics.map((topic) => topic.status)).toEqual(["upcoming"]);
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
    expect(positions[0].topics.map((topic) => topic.status)).toEqual(["upcoming"]);
  });

  it("maps completed tasks to completed topics and the next topic to current", () => {
    const snapshot: PublicShare = {
      version: 1,
      title: "Large track",
      subtitle: "",
      description: "",
      owner: "Learner",
      username: "learner",
      avatarUrl: null,
      createdAt: "2026-12-07T00:00:00Z",
      modules: [{
        title: "Stress Module",
        topics: Array.from({ length: 15 }, (_, index) => `Topic ${index + 1}`),
        questions: [],
        tasks: Array.from({ length: 15 }, (_, index) => ({ title: `Task ${index + 1}`, done: index < 5 })),
      }],
      challenges: [],
    };

    const statuses = publicModulePositions(snapshot)[0].topics.map((topic) => topic.status);
    expect(statuses.slice(0, 5)).toEqual(Array(5).fill("completed"));
    expect(statuses[5]).toBe("current");
    expect(statuses.slice(6)).toEqual(Array(9).fill("upcoming"));
  });
});
