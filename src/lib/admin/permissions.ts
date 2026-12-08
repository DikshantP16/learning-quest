export const ADMIN_PERMISSIONS = [
  "users.read",
  "users.update",
  "users.suspend",
  "users.delete",
  "roles.manage",
  "tracks.read",
  "tracks.create",
  "tracks.update",
  "tracks.delete",
  "content.manage",
  "progress.read",
  "progress.correct",
  "progress.reset",
  "rewards.manage",
  "shares.read",
  "shares.manage",
  "audit.read",
] as const;

export type AdminPermission = typeof ADMIN_PERMISSIONS[number];
export type AdminRole = "admin" | "tester";

export function hasAdminPermission(
  role: AdminRole,
  permissions: readonly string[],
  permission: AdminPermission,
) {
  return role === "admin" || permissions.includes(permission);
}

export function hasAdminPermissions(
  role: AdminRole,
  permissions: readonly string[],
  required: readonly AdminPermission[],
) {
  return required.every((permission) => hasAdminPermission(role, permissions, permission));
}
