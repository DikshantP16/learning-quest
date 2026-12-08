import "server-only";
import { requireAdminPermission, requireAdminPermissions } from "./server";
import type {
  AdminActivityRow,
  AdminAuditRow,
  AdminContext,
  AdminOverview,
  AdminPage,
  AdminShareRow,
  AdminTrackRow,
  AdminUserDetail,
  AdminUserRow,
} from "./types";
import type { AdminPermission } from "./permissions";

async function adminRpc<T>(
  context: AdminContext,
  permission: AdminPermission,
  name: string,
  args: Record<string, unknown>,
): Promise<T> {
  requireAdminPermission(context, permission);
  const { data, error } = await context.supabase.rpc(name, args);
  if (error) {
    console.error(`Admin query ${name} failed`, { code: error.code });
    throw new Error("We couldn't load this admin information. Refresh the page and try again.");
  }
  if (data === null) throw new Error("The admin service returned an empty response.");
  return data as T;
}

export function getAdminOverview(context: AdminContext, days: 7 | 30 | 90) {
  requireAdminPermissions(context, [
    "users.read",
    "tracks.read",
    "progress.read",
    "shares.read",
    "audit.read",
  ]);
  return adminRpc<AdminOverview>(context, "users.read", "admin_get_overview", { p_days: days });
}

export function getAdminUsers(
  context: AdminContext,
  search: string,
  role: string | null,
  sort: "newest" | "oldest" | "activity",
  createdAfter: string | null,
  createdBefore: string | null,
  page: number,
  pageSize: number,
) {
  requireAdminPermissions(context, ["users.read", "tracks.read", "progress.read"]);
  return adminRpc<AdminPage<AdminUserRow>>(context, "users.read", "admin_list_users", {
    p_search: search,
    p_role: role,
    p_sort: sort,
    p_created_after: createdAfter,
    p_created_before: createdBefore,
    p_page: page,
    p_page_size: pageSize,
  });
}

export function getAdminUserDetail(context: AdminContext, userId: string) {
  requireAdminPermissions(context, [
    "users.read",
    "tracks.read",
    "progress.read",
    "shares.read",
  ]);
  return adminRpc<AdminUserDetail>(context, "users.read", "admin_get_user_detail", {
    p_user_id: userId,
  });
}

export function getAdminTracks(
  context: AdminContext,
  search: string,
  page: number,
  pageSize: number,
) {
  requireAdminPermissions(context, ["tracks.read", "progress.read", "shares.read"]);
  return adminRpc<AdminPage<AdminTrackRow>>(context, "tracks.read", "admin_list_tracks", {
    p_search: search,
    p_page: page,
    p_page_size: pageSize,
  });
}

export function getAdminActivity(
  context: AdminContext,
  search: string,
  kind: string | null,
  days: 7 | 30 | 90,
  page: number,
  pageSize: number,
) {
  return adminRpc<AdminPage<AdminActivityRow>>(context, "progress.read", "admin_list_activity", {
    p_search: search,
    p_kind: kind,
    p_days: days,
    p_page: page,
    p_page_size: pageSize,
  });
}

export function getAdminShares(
  context: AdminContext,
  search: string,
  page: number,
  pageSize: number,
) {
  return adminRpc<AdminPage<AdminShareRow>>(context, "shares.read", "admin_list_shares", {
    p_search: search,
    p_page: page,
    p_page_size: pageSize,
  });
}

export function getAdminAudit(
  context: AdminContext,
  search: string,
  page: number,
  pageSize: number,
) {
  return adminRpc<AdminPage<AdminAuditRow>>(context, "audit.read", "admin_list_audit", {
    p_search: search,
    p_page: page,
    p_page_size: pageSize,
  });
}
