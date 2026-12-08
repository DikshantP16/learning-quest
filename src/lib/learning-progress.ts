import type { PublicShare, TrackContent } from "./types";

export type LearningNodeStatus = "completed" | "current" | "upcoming";

export type LearningModulePosition = {
  index: number;
  title: string;
  nodes: Array<{ title: string; status: LearningNodeStatus; completedAt?: string | null }>;
  percent: number;
  completed: number;
  total: number;
};

export function orderLearningModules<T extends Pick<LearningModulePosition, "index">>(modules: T[]): T[] {
  return [...modules].sort((a, b) => a.index - b.index);
}

export function publicShareProgress(snapshot: PublicShare) {
  const tasks = [...snapshot.modules.flatMap((module) => module.tasks), ...snapshot.challenges];
  const completed = tasks.filter((task) => task.done).length;
  return {
    completed,
    total: tasks.length,
    percent: tasks.length ? Math.round(completed / tasks.length * 100) : 0,
  };
}

export function publicModulePositions(snapshot: PublicShare): LearningModulePosition[] {
  const firstPartialIndex = snapshot.modules.findIndex((module) => {
    const total = module.tasks.length;
    const completed = module.tasks.filter((task) => task.done).length;
    return total > 0 && completed > 0 && completed < total;
  });

  return snapshot.modules.map((module, index) => {
    const total = module.tasks.length;
    const completed = module.tasks.filter((task) => task.done).length;
    const percent = total ? Math.round(completed / total * 100) : 0;
    const moduleActive = firstPartialIndex === index;

    let hasCurrentNode = false;
    const nodes = module.tasks.map((task) => {
      const current = moduleActive && !task.done && !hasCurrentNode;
      if (current) hasCurrentNode = true;
      return {
        title: task.title,
        status: task.done ? "completed" as const : current ? "current" as const : "upcoming" as const,
        completedAt: task.done ? task.completedAt ?? null : null,
      };
    });
    return { index, title: module.title, nodes, percent, completed, total };
  });
}

export function trackModulePositions(track: TrackContent): LearningModulePosition[] {
  const firstPartialIndex = track.modules.findIndex((module) => {
    const total = module.tasks.length;
    const completed = module.tasks.filter((task) => task.done).length;
    return total > 0 && completed > 0 && completed < total;
  });
  return track.modules.map((module, index) => {
    const total = module.tasks.length;
    const completed = module.tasks.filter((task) => task.done).length;
    const percent = total ? Math.round(completed / total * 100) : 0;
    const moduleActive = firstPartialIndex === index;
    let hasCurrentNode = false;
    const nodes = module.tasks.map((task) => {
      const current = moduleActive && !task.done && !hasCurrentNode;
      if (current) hasCurrentNode = true;
      return {
        title: task.title,
        status: task.done ? "completed" as const : current ? "current" as const : "upcoming" as const,
      };
    });
    return {
      index,
      title: module.title,
      percent,
      completed,
      total,
      nodes,
    };
  });
}
