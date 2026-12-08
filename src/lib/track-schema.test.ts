import { describe, expect, it } from "vitest";
import { normalizeImportedTrack } from "./track-schema";

describe("Learning Quest content imports", () => {
  it("normalizes the .learningtrack format, including structured topics and challenge categories", () => {
    const track = normalizeImportedTrack({
      format: "learning-quest-content",
      schemaVersion: 1,
      track: {
        ownerName: "Learner",
        name: "Python to AI Backend",
        subtitle: "Build production-ready AI backends",
        description: "A practical learning path.",
      },
      modules: [{
        number: 1,
        title: "Python foundations",
        topics: [{ title: "Core syntax", subtopics: ["Variables", "Functions"] }],
        questions: ["What does a function return?"],
        tasks: ["Write a reusable function"],
      }],
      coding: ["Build a small API"],
      machine: ["Deploy the API locally"],
      rewards: [{ name: "First project" }],
    });

    expect(track.title).toBe("Python to AI Backend");
    expect(track.modules[0].topics).toEqual(["Core syntax: Variables, Functions"]);
    expect(track.modules[0].tasks.map(({ title }) => title)).toEqual(["Write a reusable function"]);
    expect(track.challenges.map(({ type }) => type)).toEqual(["Coding", "Build"]);
    expect(track.rewards).toEqual([{ name: "First project" }]);
  });

  it("rejects imported content that exceeds the track challenge limit", () => {
    expect(() => normalizeImportedTrack({
      format: "learning-quest-content",
      schemaVersion: 1,
      track: { name: "Too many challenges" },
      modules: [{ title: "Module", tasks: ["One step"] }],
      coding: Array.from({ length: 101 }, (_, index) => `Challenge ${index + 1}`),
    })).toThrow();
  });
});
