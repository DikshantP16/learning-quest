import type { PublicShare, TrackContent } from "./types";

export type LearningNodeStatus = "completed" | "current" | "upcoming";

export type LearningModulePosition = {
  index: number;
  title: string;
  topics: Array<{ title: string; status: LearningNodeStatus; completedAt?: string | null }>;
  percent: number;
  completed: number;
  total: number;
};

export function publicModulePositions(snapshot: PublicShare): LearningModulePosition[] {
  const firstPartialIndex = snapshot.modules.findIndex((module) => {
    const total = module.tasks.length;
    const completed = module.tasks.filter((task) => task.done).length;
    return total > 0 && completed > 0 && completed < total;
  });
  const allComplete = snapshot.modules.length > 0 && snapshot.modules.every((module) =>
    module.tasks.length > 0 && module.tasks.every((task) => task.done),
  );

  const positions = snapshot.modules.map((module, index) => {
    const total = module.tasks.length;
    const completed = module.tasks.filter((task) => task.done).length;
    const percent = total ? Math.round(completed / total * 100) : 0;
    const moduleCompleted = total > 0 && completed === total;
    const moduleActive = firstPartialIndex === index;

    const topics = module.topics.map((title, topicIndex) => {
      let status: LearningNodeStatus = "upcoming";
      if (allComplete || moduleCompleted || topicIndex < completed) status = "completed";
      else if (moduleActive && topicIndex === completed) status = "current";
      return { title, status, completedAt: status === "completed" ? module.tasks[topicIndex]?.completedAt : null };
    });
    return { index, title: module.title, topics, percent, completed, total };
  });
  return positions;
}

export function trackModulePositions(track: TrackContent): LearningModulePosition[] {
  const firstPartialIndex = track.modules.findIndex((module) => {
    const total = module.tasks.length;
    const completed = module.tasks.filter((task) => task.done).length;
    return total > 0 && completed > 0 && completed < total;
  });
  const allComplete = track.modules.length > 0 && track.modules.every((module) =>
    module.tasks.length > 0 && module.tasks.every((task) => task.done),
  );
  return track.modules.map((module, index) => {
    const total = module.tasks.length;
    const completed = module.tasks.filter((task) => task.done).length;
    const percent = total ? Math.round(completed / total * 100) : 0;
    const moduleCompleted = total > 0 && completed === total;
    const moduleActive = firstPartialIndex === index;
    return {
      index,
      title: module.title,
      percent,
      completed,
      total,
      topics: module.topics.map((title, topicIndex) => ({
        title,
        status: allComplete || moduleCompleted || topicIndex < completed
          ? "completed"
          : moduleActive && topicIndex === completed
            ? "current"
            : "upcoming",
      })),
    };
  });
}
