import { z } from "zod";
import type { TrackContent } from "./types";

const taskSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(300),
  done: z.boolean().default(false),
  type: z.string().max(80).optional(),
});

const moduleSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(160),
  topics: z.array(z.string().max(500)).max(100).default([]),
  questions: z.array(z.string().max(1000)).max(100).default([]),
  tasks: z.array(taskSchema).max(100).default([]),
});

export const trackSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  legacyId: z.string().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(80),
  subtitle: z.string().max(140).default(""),
  description: z.string().max(180).default(""),
  modules: z.array(moduleSchema).max(40).default([]),
  challenges: z.array(taskSchema).max(100).default([]),
  rewards: z.array(z.unknown()).max(500).default([]),
  shares: z.array(z.object({
    id: z.string().min(1).max(100),
    title: z.string().max(100),
    percent: z.number().min(0).max(100),
    url: z.string().max(10000),
    createdAt: z.string().max(80),
  })).max(100).optional(),
  updatedAt: z.string().max(80).optional(),
}).superRefine((track, context) => {
  const taskCount = track.modules.reduce((total, module) => total + module.tasks.length, 0) + track.challenges.length;
  if (taskCount > 300) context.addIssue({ code: "custom", message: "A track can have up to 300 steps. Split larger tracks into separate tracks." });
});

export const legacyBackupSchema = z.object({
  format: z.literal("learning-quest-browser-backup"),
  schemaVersion: z.literal(1),
  exportedAt: z.string().max(80),
  user: z.object({
    id: z.string().min(1).max(100),
    name: z.string().trim().min(1).max(80),
    username: z.string().regex(/^[A-Za-z0-9_]{3,24}$/),
    email: z.string().email().max(254),
    avatar: z.string().max(2_000_000).default(""),
    theme: z.enum(["light", "dark"]).default("dark"),
  }),
  tracks: z.array(trackSchema).max(100),
});

export type TrackInput = z.input<typeof trackSchema>;

const exportedTask = z.object({ title: z.string().trim().min(1).max(300), done: z.boolean() });
const legacyExportSchema = z.object({
  format: z.literal("trackwell-progress"),
  schemaVersion: z.literal(1),
  title: z.string().trim().min(1).max(80),
  subtitle: z.string().max(140).optional(),
  description: z.string().max(180),
  modules: z.array(z.object({
    title: z.string().trim().min(1).max(160),
    topics: z.array(z.string().max(500)).default([]),
    questions: z.array(z.string().max(1000)).default([]),
    tasks: z.array(exportedTask).max(100),
  })).max(40),
  challenges: z.array(exportedTask.extend({ type: z.string().max(80) })).max(100).default([]),
  rewards: z.array(z.unknown()).max(500).default([]),
});

const basicTrackSchema = z.object({
  title: z.string().trim().min(1).max(80),
  description: z.string().max(180).optional(),
  modules: z.array(z.object({
    title: z.string().trim().min(1).max(160),
    tasks: z.array(z.string().trim().min(1).max(300)).max(100),
  })).min(1).max(40),
});

const learningContentSchema = z.object({
  format: z.literal("learning-quest-content"),
  schemaVersion: z.literal(1),
  track: z.object({
    ownerName: z.string().max(80).optional(),
    name: z.string().trim().min(1).max(80),
    subtitle: z.string().max(140).optional(),
    description: z.string().max(180).default(""),
  }),
  modules: z.array(z.object({
    title: z.string().trim().min(1).max(160),
    topics: z.array(z.union([
      z.string().max(500),
      z.object({ title: z.string().trim().min(1).max(160), subtopics: z.array(z.string().max(300)).optional() }),
    ])).default([]),
    questions: z.array(z.string().max(1000)).default([]),
    tasks: z.array(z.string().trim().min(1).max(300)).max(100),
  })).min(1).max(40),
  coding: z.array(z.string().trim().min(1).max(300)).default([]),
  machine: z.array(z.string().trim().min(1).max(300)).default([]),
  rewards: z.array(z.unknown()).max(500).default([]),
});

function newId() {
  return crypto.randomUUID();
}

function validateNormalizedTrack(track: TrackContent): TrackContent {
  trackSchema.parse(track);
  return track;
}

export function normalizeImportedTrack(value: unknown): TrackContent {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Paste a JSON object for a Learning Quest track or export.");
  const record = value as Record<string, unknown>;
  if (record.format === "trackwell-progress") {
    const data = legacyExportSchema.parse(value);
    return validateNormalizedTrack({
      id: newId(), title: data.title, subtitle: data.subtitle || "", description: data.description,
      modules: data.modules.map((module) => ({
        id: newId(), title: module.title, topics: module.topics, questions: module.questions,
        tasks: module.tasks.map((task) => ({ id: newId(), ...task })),
      })),
      challenges: data.challenges.map((task) => ({ id: newId(), ...task })),
      rewards: data.rewards,
    });
  }
  if (record.format === "learning-quest-content") {
    const data = learningContentSchema.parse(value);
    return validateNormalizedTrack({
      id: newId(), title: data.track.name, subtitle: data.track.subtitle || "",
      description: data.track.description,
      modules: data.modules.map((module) => ({
        id: newId(), title: module.title,
        topics: module.topics.map((topic) => typeof topic === "string" ? topic : `${topic.title}${topic.subtopics?.length ? `: ${topic.subtopics.join(", ")}` : ""}`),
        questions: module.questions,
        tasks: module.tasks.map((title) => ({ id: newId(), title, done: false })),
      })),
      challenges: [
        ...data.coding.map((title) => ({ id: newId(), title, done: false, type: "Coding" })),
        ...data.machine.map((title) => ({ id: newId(), title, done: false, type: "Build" })),
      ],
      rewards: data.rewards,
    });
  }
  const data = basicTrackSchema.parse(value);
  return validateNormalizedTrack({
    id: newId(), title: data.title, subtitle: "", description: data.description || "",
    modules: data.modules.map((module) => ({
      id: newId(), title: module.title, topics: [], questions: [],
      tasks: module.tasks.map((title) => ({ id: newId(), title, done: false })),
    })),
    challenges: [], rewards: [],
  });
}
