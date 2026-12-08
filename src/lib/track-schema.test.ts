import { describe, expect, it } from "vitest";
import { learningQuestFromTrack, normalizeImportedTrack, trackSchema, validateLearningQuestDocument } from "./track-schema";

describe("Learning Quest content imports", () => {
  it("normalizes null task types returned by the existing database payload", () => {
    const track = trackSchema.parse({
      id: "00000000-0000-4000-8000-000000000001",
      title: "Existing track",
      modules: [{
        id: "00000000-0000-4000-8000-000000000002",
        title: "Module",
        topics: [],
        questions: [],
        tasks: [{
          id: "00000000-0000-4000-8000-000000000003",
          title: "Step",
          done: false,
          type: null,
        }],
      }],
      challenges: [],
      rewards: [],
    });
    expect(track.modules[0].tasks[0].type).toBeUndefined();
  });

  it("validates and normalizes the canonical .learningquest format", () => {
    const result = validateLearningQuestDocument({
      format: "learningquest",
      schemaVersion: "1.0.0",
      metadata: {
        title: "Python Backend",
        learningGoal: "Become a backend developer",
        currentLevel: "intermediate",
        targetOutcome: "Prepare for interviews",
      },
      preferences: { rewards: [{ title: "Chinese food" }] },
      modules: [{
        id: "module-1",
        title: "Python fundamentals",
        order: 1,
        tasks: [{ title: "Install Python and verify the interpreter" }],
        topics: [{
          id: "topic-1",
          title: "Variables",
          order: 1,
          resources: [{ title: "Docs", url: "https://docs.python.org/" }],
        }],
      }],
    });
    expect(result.ok).toBe(true);
    if (!result.document) throw new Error("Expected canonical document");
    const track = normalizeImportedTrack(result.document);
    expect(track.title).toBe("Python Backend");
    expect(track.modules[0].topicDetails?.[0].resources?.[0].url).toBe("https://docs.python.org/");
    expect(track.modules[0].tasks.map(({ title }) => title)).toEqual(["Install Python and verify the interpreter"]);
  });

  it("rejects unsupported schema versions and topic limits", () => {
    expect(validateLearningQuestDocument({
      format: "learningquest",
      schemaVersion: "2.0.0",
      metadata: { title: "Invalid" },
      modules: [{ title: "Module", topics: [{ title: "Topic" }] }],
    }).ok).toBe(false);

    expect(validateLearningQuestDocument({
      format: "learningquest",
      schemaVersion: "1.0.0",
      metadata: { title: "Too many topics" },
      modules: [{
        title: "Module",
        topics: Array.from({ length: 26 }, (_, index) => ({ title: `Topic ${index + 1}` })),
      }],
    }).ok).toBe(false);
  });

  it("exports a re-importable canonical document", () => {
    const document = learningQuestFromTrack({
      id: "track-1",
      title: "Python",
      subtitle: "",
      description: "Backend learning",
      modules: [{
        id: "module-1",
        title: "Fundamentals",
        topics: ["Variables"],
        questions: [],
        tasks: [],
      }],
      challenges: [],
      rewards: [{ title: "Dinner" }],
    });
    expect(document.format).toBe("learningquest");
    expect(document.schemaVersion).toBe("1.0.0");
    expect(document.modules[0].tasks).toEqual([{ title: "Variables" }]);
    expect(validateLearningQuestDocument(document).ok).toBe(true);
  });

  it("exports RPC payloads with nullable database metadata", () => {
    const document = learningQuestFromTrack({
      id: "track-1",
      title: "Imported",
      subtitle: "",
      description: "",
      learningGoal: null,
      currentLevel: null,
      targetOutcome: null,
      createdAt: "2026-12-08T11:00:00+00:00",
      modules: [{
        id: "module-1",
        title: "Module",
        description: null,
        topics: ["Topic"],
        questions: [],
        tasks: [],
        topicDetails: [{
          id: "topic-1",
          title: "Topic",
          description: null,
          order: 1,
          estimatedMinutes: null,
          resources: [],
          exercises: [],
          completionCriteria: [],
          notes: null,
        }],
      }],
      challenges: [],
      rewards: [],
    });

    expect(validateLearningQuestDocument(document).ok).toBe(true);
    expect(document.metadata.learningGoal).toBeUndefined();
    expect(document.metadata.createdAt).toBe("2026-12-08T11:00:00.000Z");
    expect(document.modules[0].topics[0].description).toBeUndefined();
    expect(document.modules[0].tasks).toEqual([{ title: "Topic" }]);
  });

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
