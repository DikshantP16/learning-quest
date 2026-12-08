import type { AdminPermission, AdminRole } from "./permissions";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

export type AdminMembership = {
  role: AdminRole;
  permissions: AdminPermission[];
};

export type AdminContext = {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  user: {
    id: string;
    email?: string;
  };
  membership: AdminMembership;
  displayName: string;
  username: string;
};

export type AdminPage<T> = {
  page: number;
  pageSize: number;
  total: number;
  items: T[];
};

export type AdminMetricKey =
  | "totalUsers"
  | "newUsers"
  | "activeUsers"
  | "totalTracks"
  | "totalModules"
  | "totalTopics"
  | "totalSessions"
  | "publicShares";

export type AdminOverview = {
  periodDays: 7 | 30 | 90;
  metrics: Record<AdminMetricKey, number>;
  userGrowth: Array<{ date: string; count: number }>;
  activityTrend: Array<{ date: string; count: number }>;
  recentUsers: Array<{
    id: string;
    username: string;
    displayName: string;
    createdAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    kind: string;
    xpDelta: number;
    createdAt: string;
    userName: string;
    username: string;
    trackTitle: string | null;
  }>;
  mostActiveTracks: Array<{ id: string; title: string; activityCount: number }>;
  recentAdminActions: Array<{
    id: string;
    action: string;
    entityType: string;
    success: boolean;
    createdAt: string;
  }>;
};

export type AdminUserRow = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarPath: string | null;
  createdAt: string;
  xp: number;
  role: string;
  trackCount: number;
  completedSteps: number;
  totalSteps: number;
  lastActivityAt: string | null;
};

export type AdminUserDetail = {
  profile: {
    id: string;
    username: string;
    displayName: string;
    email: string;
    avatarPath: string | null;
    createdAt: string;
    updatedAt: string;
    xp: number;
    role: string;
  };
  summary: {
    trackCount: number;
    completedSteps: number;
    totalSteps: number;
    eventCount: number;
    sessionCount: number;
  };
  tracks: Array<{
    id: string;
    title: string;
    subtitle: string;
    description: string;
    createdAt: string;
    updatedAt: string;
    moduleCount: number;
    topicCount: number;
    shareCount: number;
  }>;
  activity: Array<{
    id: string;
    kind: string;
    xpDelta: number;
    createdAt: string;
    trackTitle: string | null;
  }>;
  sessions: Array<{
    id: string;
    startedAt: string;
    endedAt: string | null;
    durationSeconds: number | null;
    trackTitle: string | null;
  }>;
  shares: Array<{
    id: string;
    token: string;
    createdAt: string;
    trackTitle: string;
  }>;
};

export type AdminTrackRow = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  ownerId: string;
  ownerName: string;
  ownerUsername: string;
  createdAt: string;
  updatedAt: string;
  moduleCount: number;
  topicCount: number;
  stepCount: number;
  shareCount: number;
  completedSteps: number;
};

export type AdminActivityRow = {
  id: string;
  kind: string;
  xpDelta: number;
  createdAt: string;
  userId: string;
  userName: string;
  username: string;
  trackTitle: string | null;
  durationSeconds: number | null;
};

export type AdminShareRow = {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerUsername: string;
  trackId: string;
  trackTitle: string;
  token: string;
  createdAt: string;
};

export type AdminAuditRow = {
  id: string;
  actorUserId: string | null;
  targetUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  success: boolean;
  beforeValues: Record<string, unknown> | null;
  afterValues: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};
