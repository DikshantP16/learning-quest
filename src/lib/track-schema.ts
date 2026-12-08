import { z } from "zod";
import type { TrackContent } from "./types";

const taskSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(300),
  done: z.boolean().default(false),
  type: z.string().max(80).nullish().transform((value) => value ?? undefined),
});

const moduleSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(160),
  topics: z.array(z.string().max(500)).max(25).default([]),
  questions: z.array(z.string().max(1000)).max(100).default([]),
  tasks: z.array(taskSchema).max(100).default([]),
});

export const trackSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  legacyId: z.string().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(80),
  subtitle: z.string().max(140).default(""),
  description: z.string().max(180).default(""),
  modules: z.array(moduleSchema).max(49).default([]),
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

export const LEARNINGQUEST_LIMITS = {
  fileBytes: 700_000,
  maxModules: 49,
  maxTopicsPerModule: 25,
  maxTitleLength: 80,
  maxDescriptionLength: 180,
  maxModuleTitleLength: 160,
  maxTopicTitleLength: 300,
  maxResourcesPerTopic: 50,
  maxRewards: 100,
} as const;

const canonicalRewardSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(500).optional(),
});

const canonicalResourceSchema = z.object({
  title: z.string().trim().min(1).max(160),
  url: z.string().trim().url().max(2000),
});

const canonicalExerciseSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(1000).optional(),
});

const canonicalTaskSchema = z.object({
  title: z.string().trim().min(1).max(300),
});

const canonicalTopicSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(1000).optional(),
  order: z.number().int().min(1).max(25).optional(),
  estimatedMinutes: z.number().int().min(1).max(10080).optional(),
  resources: z.array(canonicalResourceSchema).max(LEARNINGQUEST_LIMITS.maxResourcesPerTopic).default([]),
  exercises: z.array(canonicalExerciseSchema).max(100).default([]),
  completionCriteria: z.array(z.string().trim().min(1).max(500)).max(50).default([]),
  notes: z.string().trim().max(5000).optional(),
});

const canonicalModuleSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(LEARNINGQUEST_LIMITS.maxModuleTitleLength),
  description: z.string().trim().max(1000).optional(),
  order: z.number().int().min(1).max(49).optional(),
  topics: z.array(canonicalTopicSchema).min(1).max(LEARNINGQUEST_LIMITS.maxTopicsPerModule),
  tasks: z.array(canonicalTaskSchema).max(100).default([]),
});

export const learningQuestSchema = z.object({
  format: z.literal("learningquest"),
  schemaVersion: z.literal("1.0.0"),
  metadata: z.object({
    title: z.string().trim().min(1).max(LEARNINGQUEST_LIMITS.maxTitleLength),
    description: z.string().trim().max(LEARNINGQUEST_LIMITS.maxDescriptionLength).optional(),
    learningGoal: z.string().trim().min(1).max(2000).optional(),
    currentLevel: z.enum(["beginner", "intermediate", "advanced", "expert"]).optional(),
    targetOutcome: z.string().trim().max(2000).optional(),
    createdAt: z.string().datetime().optional(),
  }),
  preferences: z.object({
    rewards: z.array(canonicalRewardSchema).max(LEARNINGQUEST_LIMITS.maxRewards).default([]),
  }).optional(),
  modules: z.array(canonicalModuleSchema).min(1).max(LEARNINGQUEST_LIMITS.maxModules),
}).superRefine((document, context) => {
  const moduleIds = new Set<string>();
  const topicIds = new Set<string>();
  let totalTasks = 0;
  document.modules.forEach((module, moduleIndex) => {
    const taskCount = module.tasks.length || module.topics.reduce(
      (count, topic) => count + Math.max(topic.exercises.length, 1),
      0,
    );
    if (taskCount > 100) {
      context.addIssue({ code: "custom", path: ["modules", moduleIndex, "tasks"], message: "A module can contain up to 100 checkable steps." });
    }
    totalTasks += taskCount;
    if (module.id) {
      if (moduleIds.has(module.id)) context.addIssue({ code: "custom", path: ["modules", moduleIndex, "id"], message: "Duplicate module ID." });
      moduleIds.add(module.id);
    }
    if (module.order !== undefined && module.order !== moduleIndex + 1) {
      context.addIssue({ code: "custom", path: ["modules", moduleIndex, "order"], message: "Module ordering must start at 1 and increase by 1." });
    }
    module.topics.forEach((topic, topicIndex) => {
      if (topic.id) {
        if (topicIds.has(topic.id)) context.addIssue({ code: "custom", path: ["modules", moduleIndex, "topics", topicIndex, "id"], message: "Duplicate topic ID." });
        topicIds.add(topic.id);
      }
      if (topic.order !== undefined && topic.order !== topicIndex + 1) {
        context.addIssue({ code: "custom", path: ["modules", moduleIndex, "topics", topicIndex, "order"], message: "Topic ordering must start at 1 and increase by 1." });
      }
    });
  });
  if (totalTasks > 300) {
    context.addIssue({ code: "custom", path: ["modules"], message: "A track can contain up to 300 checkable steps." });
  }
});

export type LearningQuestDocument = z.infer<typeof learningQuestSchema>;

export function learningQuestTaskTitles(module: LearningQuestDocument["modules"][number]) {
  return module.tasks.length
    ? module.tasks.map(({ title }) => title)
    : module.topics.flatMap((topic) => topic.exercises.length
      ? topic.exercises.map(({ title }) => title)
      : [topic.title]);
}

export function learningQuestTaskCount(document: LearningQuestDocument) {
  return document.modules.reduce((count, module) => count + learningQuestTaskTitles(module).length, 0);
}

function canonicalTimestamp(value: string | null | undefined) {
  if (value == null) return undefined;
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime())) throw new Error("The track creation timestamp is invalid.");
  return timestamp.toISOString();
}

function tasksFromModule(module: TrackContent["modules"][number]) {
  if (module.tasks.length) return module.tasks.map(({ title }) => ({ title }));
  const topics = module.topicDetails?.length
    ? module.topicDetails
    : module.topics.map((title) => ({ title, exercises: [] }));
  return topics.flatMap((topic) => topic.exercises?.length
    ? topic.exercises.map(({ title }) => ({ title }))
    : [{ title: topic.title }]);
}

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

export function validateLearningQuestDocument(value: unknown): {
  ok: boolean;
  document?: LearningQuestDocument;
  errors: string[];
} {
  const result = learningQuestSchema.safeParse(value);
  if (result.success) return { ok: true, document: result.data, errors: [] };
  return {
    ok: false,
    errors: result.error.issues.map((issue) => {
      const location = issue.path.length ? issue.path.join(" → ") : "document";
      return `${location}: ${issue.message}`;
    }),
  };
}

export function learningQuestFromTrack(track: TrackContent): LearningQuestDocument {
  const rewards = (Array.isArray(track.rewards) ? track.rewards : [])
    .flatMap((reward) => {
      if (typeof reward === "string") return reward.trim() ? [{ title: reward.trim().slice(0, 160) }] : [];
      if (!reward || typeof reward !== "object") return [];
      const record = reward as Record<string, unknown>;
      const title = typeof record.title === "string"
        ? record.title
        : typeof record.name === "string"
          ? record.name
          : "";
      if (!title.trim()) return [];
      return [{
        title: title.trim().slice(0, 160),
        ...(typeof record.description === "string" ? { description: record.description.slice(0, 500) } : {}),
      }];
    });
  return learningQuestSchema.parse({
    format: "learningquest",
    schemaVersion: "1.0.0",
    metadata: {
      title: track.title,
      description: track.description,
      learningGoal: track.learningGoal ?? undefined,
      currentLevel: track.currentLevel ?? undefined,
      targetOutcome: track.targetOutcome ?? undefined,
      createdAt: canonicalTimestamp(track.createdAt),
    },
    preferences: { rewards },
    modules: track.modules.map((module, moduleIndex) => {
      const topics: NonNullable<TrackContent["modules"][number]["topicDetails"]> = module.topicDetails?.length
        ? module.topicDetails
        : module.topics.map((title, topicIndex) => ({ id: newId(), title, order: topicIndex + 1 }));
      return {
        id: module.id,
        title: module.title,
        description: module.description ?? undefined,
        order: moduleIndex + 1,
        tasks: tasksFromModule(module),
        topics: topics.map((topic, topicIndex) => ({
          ...topic,
          description: topic.description ?? undefined,
          estimatedMinutes: topic.estimatedMinutes ?? undefined,
          notes: topic.notes ?? undefined,
          order: topicIndex + 1,
        })),
      };
    }),
  });
}

export function normalizeImportedTrack(value: unknown): TrackContent {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Paste a JSON object for a Learning Quest track or export.");
  const record = value as Record<string, unknown>;
  if (record.format === "learningquest") {
    const validation = validateLearningQuestDocument(value);
    if (!validation.ok) throw new Error(validation.errors.join("\n"));
    const data = validation.document!;
    const metadata = data.metadata;
    return validateNormalizedTrack({
      id: newId(),
      title: metadata.title,
      subtitle: "",
      description: metadata.description || "",
      learningGoal: metadata.learningGoal,
      currentLevel: metadata.currentLevel,
      targetOutcome: metadata.targetOutcome,
      createdAt: metadata.createdAt,
      modules: data.modules.map((module) => ({
        id: module.id || newId(),
        title: module.title,
        description: module.description,
        topicDetails: module.topics.map((topic) => ({
          id: topic.id || newId(),
          title: topic.title,
          description: topic.description,
          order: topic.order || 1,
          estimatedMinutes: topic.estimatedMinutes,
          resources: topic.resources,
          exercises: topic.exercises,
          completionCriteria: topic.completionCriteria,
          notes: topic.notes,
        })),
        topics: module.topics.map((topic) => topic.title),
        questions: [],
        tasks: module.tasks.length
          ? module.tasks.map(({ title }) => ({ id: newId(), title, done: false }))
          : module.topics.flatMap((topic) => topic.exercises.length
            ? topic.exercises.map(({ title }) => ({ id: newId(), title, done: false }))
            : [{ id: newId(), title: topic.title, done: false }]),
      })),
      challenges: [],
      rewards: data.preferences?.rewards || [],
      shares: [],
    });
  }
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
