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
          tasks: [{ title: "Build a page", done: true }],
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
    expect(positions[1].topics.map((topic) => topic.status)).toEqual(["current", "upcoming"]);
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
});
