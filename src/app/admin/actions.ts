"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normalizeUsername, validateUsername } from "@/lib/auth-validation";
import { getAdminContext } from "@/lib/admin/server";

export type AdminActionState = {
  error?: string;
  message?: string;
};

const userIdSchema = z.string().uuid();

export async function updateAdminUserProfileAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const userId = userIdSchema.safeParse(String(formData.get("userId") || ""));
  const displayName = String(formData.get("displayName") || "").trim();
  const username = normalizeUsername(String(formData.get("username") || ""));
  if (!userId.success) return { error: "This user could not be identified. Refresh the page and try again." };
  if (!displayName || displayName.length > 80) return { error: "Enter a display name up to 80 characters." };
  const usernameError = validateUsername(username);
  if (usernameError) return { error: usernameError };

  const context = await getAdminContext();
  const { data, error } = await context.supabase.rpc("admin_update_user_profile", {
    p_user_id: userId.data,
    p_display_name: displayName,
    p_username: username,
  });
  if (error) {
    console.error("Admin profile update failed", { code: error.code });
    return { error: "We couldn't update this profile. Refresh and try again." };
  }
  const result = data as { ok?: boolean; error?: string };
  if (!result?.ok) {
    const messages: Record<string, string> = {
      permission_denied: "You don't have permission to edit user profiles.",
      invalid_input: "Review the profile details and try again.",
      username_taken: "That username is already taken. Choose another.",
      not_found: "This user could not be found.",
    };
    return { error: messages[result?.error || ""] || "We couldn't update this profile." };
  }

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId.data}`);
  return { message: "Profile updated." };
}

export async function updateAdminUserRoleAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const userId = userIdSchema.safeParse(String(formData.get("userId") || ""));
  const role = String(formData.get("role") || "");
  if (!userId.success || !["admin", "tester", "member"].includes(role)) {
    return { error: "Choose a valid role and try again." };
  }

  const context = await getAdminContext();
  const { data, error } = await context.supabase.rpc("admin_set_user_role", {
    p_user_id: userId.data,
    p_role: role,
  });
  if (error) {
    console.error("Admin role update failed", { code: error.code });
    return { error: "We couldn't update this user's access. Refresh and try again." };
  }
  const result = data as { ok?: boolean; error?: string; changed?: boolean };
  if (!result?.ok) {
    const messages: Record<string, string> = {
      permission_denied: "You don't have permission to manage roles.",
      invalid_input: "Choose a valid role and try again.",
      self_role_change: "You can't change your own admin access.",
      final_admin: "The last administrator must keep access. Assign another administrator first.",
      not_found: "This user could not be found.",
    };
    return { error: messages[result?.error || ""] || "We couldn't update this user's access." };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId.data}`);
  return { message: result.changed === false ? "No access changes were needed." : "User access updated." };
}

export async function revokeAdminShareAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const shareId = userIdSchema.safeParse(String(formData.get("shareId") || ""));
  if (!shareId.success) return { error: "This share link could not be identified. Refresh and try again." };

  const context = await getAdminContext();
  const { data, error } = await context.supabase.rpc("admin_revoke_share", {
    p_share_id: shareId.data,
  });
  if (error) {
    console.error("Admin share revocation failed", { code: error.code });
    return { error: "We couldn't revoke this share link. Refresh and try again." };
  }
  const result = data as { ok?: boolean; error?: string };
  if (!result?.ok) {
    const messages: Record<string, string> = {
      permission_denied: "You don't have permission to manage share links.",
      invalid_input: "This share link could not be identified.",
      not_found: "This share link is already unavailable.",
    };
    return { error: messages[result?.error || ""] || "We couldn't revoke this share link." };
  }

  revalidatePath("/admin/shares");
  revalidatePath("/admin");
  return { message: "Share link revoked." };
}
