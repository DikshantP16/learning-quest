export type TrackTask = {
  id: string;
  title: string;
  done: boolean;
  type?: string;
};

export type TrackModule = {
  id: string;
  title: string;
  description?: string | null;
  topicDetails?: Array<{
    id: string;
    title: string;
    description?: string | null;
    order: number;
    estimatedMinutes?: number | null;
    resources?: Array<{ title: string; url: string }>;
    exercises?: Array<{ title: string; description?: string }>;
    completionCriteria?: string[];
    notes?: string | null;
  }>;
  topics: string[];
  questions: string[];
  tasks: TrackTask[];
};

export type TrackContent = {
  id: string;
  legacyId?: string;
  title: string;
  subtitle: string;
  description: string;
  learningGoal?: string | null;
  currentLevel?: "beginner" | "intermediate" | "advanced" | "expert" | null;
  targetOutcome?: string | null;
  createdAt?: string | null;
  modules: TrackModule[];
  challenges: TrackTask[];
  rewards: unknown[];
  shares?: Array<{ id: string; title: string; percent: number; url: string; createdAt: string }>;
  updatedAt?: string;
};

export type Profile = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  theme: "light" | "dark";
};

export type PublicShare = {
  version: 1;
  title: string;
  subtitle: string;
  description: string;
  owner: string;
  username: string;
  avatarUrl: string | null;
  createdAt: string;
  modules: Array<{
    title: string;
    topics: string[];
    questions: string[];
    tasks: Array<{ title: string; done: boolean; completedAt?: string | null }>;
  }>;
  challenges: Array<{ title: string; done: boolean; type: string }>;
};

export type LegacyBackup = {
  format: "learning-quest-browser-backup";
  schemaVersion: 1;
  exportedAt: string;
  user: {
    id: string;
    name: string;
    username: string;
    email: string;
    avatar: string;
    theme: "light" | "dark";
  };
  tracks: Array<Omit<TrackContent, "id" | "modules" | "challenges"> & {
    id?: string;
    modules: Array<Omit<TrackModule, "id" | "tasks"> & {
      id?: string;
      tasks: Array<Omit<TrackTask, "id"> & { id?: string }>;
    }>;
    challenges: Array<Omit<TrackTask, "id"> & { id?: string }>;
  }>;
};
