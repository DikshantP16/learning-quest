import { describe, expect, it } from "vitest";
import { parsePublicShare } from "./public-share";

describe("public share snapshots", () => {
  it("preserves database completion timestamps with timezone offsets", () => {
    const snapshot = parsePublicShare({
      version: 1,
      title: "Frontend",
      owner: "Learner",
      createdAt: "2026-12-07T00:00:00Z",
      modules: [{
        title: "HTML",
        topics: ["Semantics"],
        tasks: [{
          title: "Build a page",
          done: true,
          completedAt: "2026-11-26T14:00:00+00:00",
        }],
      }],
    });

    expect(snapshot?.modules[0].tasks[0].completedAt).toBe("2026-11-26T14:00:00+00:00");
  });
});
