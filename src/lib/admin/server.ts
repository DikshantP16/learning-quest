import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { hasAdminPermission, hasAdminPermissions, type AdminPermission } from "./permissions";
import type { AdminContext, AdminMembership } from "./types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeRedirectTarget } from "@/lib/auth-validation";

export const getAdminContext = cache(async (): Promise<AdminContext> => {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError && authError.name !== "AuthSessionMissingError") {
    console.error("Admin authentication check failed", authError.name);
    throw new Error("We couldn't verify admin access. Refresh the page and try again.");
  }
  if (!user) {
    const requestedPath = (await headers()).get("x-admin-return-to");
    const safePath = safeRedirectTarget(requestedPath);
    const next = safePath === "/admin" || safePath.startsWith("/admin/") ? safePath : "/admin";
    redirect(`/auth?next=${encodeURIComponent(next)}`);
  }

  const { data: membership, error: membershipError } = await supabase
    .from("admin_memberships")
    .select("role,permissions")
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    console.error("Admin membership lookup failed", { code: membershipError.code });
    throw new Error("Admin setup is not ready. Ask the system owner to finish setup.");
  }
  if (!membership || (membership.role !== "admin" && membership.role !== "tester")) notFound();

  const typedMembership: AdminMembership = {
    role: membership.role,
    permissions: Array.isArray(membership.permissions) ? membership.permissions : [],
  };
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("display_name,username")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Admin profile lookup failed", { code: profileError.code });
    throw new Error("We couldn't load your admin profile. Refresh the page and try again.");
  }

  return {
    supabase,
    user: { id: user.id, email: user.email || undefined },
    membership: typedMembership,
    displayName: profile?.display_name || user.email || "Administrator",
    username: profile?.username || "",
  };
});

export function requireAdminPermission(context: AdminContext, permission: AdminPermission) {
  if (!hasAdminPermission(context.membership.role, context.membership.permissions, permission)) {
    notFound();
  }
}

export function requireAdminPermissions(
  context: AdminContext,
  permissions: readonly AdminPermission[],
) {
  if (!hasAdminPermissions(context.membership.role, context.membership.permissions, permissions)) {
    notFound();
  }
}
