"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseConfigMessage, hasAdminKey, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { trackSchema } from "@/lib/track-schema";
import type { TrackContent } from "@/lib/types";
import { safeRedirectTarget } from "@/lib/auth-validation";
import { getSiteUrl } from "@/lib/site-url";

export type FormState = { error?: string; message?: string };

export type AuthFormState = FormState & {
  fieldErrors?: Record<string, string>;
  destinationEmail?: string;
};

function missingSupabase(): FormState {
  return { error: getSupabaseConfigMessage() };
}

export async function signInAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return missingSupabase();
  const identifier = String(formData.get("identifier") || "").trim();
  const password = String(formData.get("password") || "");
  const next = safeRedirectTarget(String(formData.get("next") || ""));
  if (!identifier || !password) return { error: "Enter your username or email and password." };

  let email = identifier.toLowerCase();
  if (!identifier.includes("@")) {
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(identifier)) return { error: "Enter a valid username or email." };
    if (!hasAdminKey()) return { error: "Username sign-in is not configured. Add the server-only Supabase service role key." };
    const admin = createSupabaseAdminClient();
    const { data: profile, error } = await admin.from("profiles").select("email").eq("username", identifier.toLowerCase()).maybeSingle();
    if (error || !profile?.email) return { error: "Username/email or password is incorrect." };
    email = profile.email;
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Username/email or password is incorrect." };
  revalidatePath("/", "layout");
  redirect(next);
}

export async function checkUsernameAction(username: string): Promise<{
  status: "available" | "taken" | "invalid" | "reserved" | "unavailable";
  suggestions?: string[];
}> {
  const normalized = username.trim().toLowerCase();
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(normalized)) {
    return { status: "invalid" };
  }
  const reserved = new Set([
    "admin", "administrator", "support", "help", "root", "learningquest",
    "learning_quest", "moderator", "system", "null", "undefined",
  ]);
  if (reserved.has(normalized)) return { status: "reserved" };
  if (!isSupabaseConfigured() || !hasAdminKey()) return { status: "unavailable" };

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("profiles").select("id").eq("username", normalized).maybeSingle();
    if (error) return { status: "unavailable" };
    if (!data) return { status: "available" };
    const base = normalized.replace(/[^a-z0-9_]/g, "").slice(0, 14) || "learner";
    return {
      status: "taken",
      suggestions: [`${base}.dev`, `${base}_${27}`, `${base}.learn`, `dev.${base}`].slice(0, 4),
    };
  } catch {
    return { status: "unavailable" };
  }
}

export async function resendSignupVerificationAction(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) return missingSupabase();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid email address.", destinationEmail: email };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
    emailRedirectTo: new URL("/auth/callback", getSiteUrl()).toString(),
    },
  });
  if (error) return { error: "We couldn’t resend the verification email. Wait a moment and try again.", destinationEmail: email };
  return { message: "A new verification email has been sent.", destinationEmail: email };
}

export async function signUpAction(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) return missingSupabase();
  const displayName = String(formData.get("displayName") || "").trim();
  const username = String(formData.get("username") || "").trim().toLowerCase();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");
  const avatar = formData.get("avatar");

  const fieldErrors: Record<string, string> = {};
  if (!displayName || displayName.length > 80) fieldErrors.displayName = "Enter your name (up to 80 characters).";
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) fieldErrors.username = "Username must be 3–24 characters: letters, numbers, and underscores.";
  if (["admin", "administrator", "support", "help", "root", "learningquest", "learning_quest", "moderator", "system", "null", "undefined"].includes(username)) {
    fieldErrors.username = "That username is reserved.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) fieldErrors.email = "Enter a valid email address.";
  if (password.length < 12 || password.length > 128) fieldErrors.password = "Use 12–128 characters.";
  if (confirmPassword !== password) fieldErrors.confirmPassword = "Passwords do not match.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  if (avatar instanceof File && (avatar.size > 8 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(avatar.type))) {
    return { error: "Use a JPEG, PNG, or WebP profile photo smaller than 8 MB." };
  }
  if (avatar instanceof File && !hasAdminKey()) return { error: "Profile-photo setup is incomplete. Add the server-only Supabase service role key, or create the account without a photo and add it later." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName, username },
      emailRedirectTo: new URL("/auth/callback", getSiteUrl()).toString(),
    },
  });
  if (error) {
    return {
      error: error.message.toLowerCase().includes("username")
        ? "That username is already taken. Try another."
        : "We couldn't create your account. Check the details or try signing in.",
    };
  }
  if (avatar instanceof File && data.user) {
    const extension = avatar.type === "image/png" ? "png" : avatar.type === "image/webp" ? "webp" : "jpg";
    const path = `${data.user.id}/profile.${extension}`;
    const admin = createSupabaseAdminClient();
    const { error: uploadError } = await admin.storage.from("avatars").upload(path, avatar, { contentType: avatar.type, upsert: true });
    if (uploadError) return { error: "Your account was created, but the photo could not be uploaded. Sign in and add it from your profile." };
    const { error: profileError } = await admin.from("profiles").update({ avatar_path: path }).eq("id", data.user.id);
    if (profileError) return { error: "Your account was created, but the profile photo could not be linked. Sign in and try again." };
  }
  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/");
  }
  return {
    message: "Check your email to confirm your new account, then sign in.",
    destinationEmail: email,
  };
}

export async function requestPasswordResetAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return missingSupabase();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  const supabase = await createSupabaseServerClient();
  const callbackUrl = new URL("/auth/callback", getSiteUrl());
  callbackUrl.searchParams.set("next", "/auth/update-password");
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: callbackUrl.toString(),
  });
  if (error) return { error: "We couldn't send a reset email right now. Please try again later." };
  return { message: "If an account exists for that email, a password-reset link is on its way." };
}

export async function updatePasswordAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return missingSupabase();
  const password = String(formData.get("password") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");
  if (password.length < 12 || password.length > 128) return { error: "Use a password with 12–128 characters." };
  if (confirmPassword !== password) return { error: "Passwords do not match." };
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return { error: "Your reset link has expired. Request a new one." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "We couldn't update your password. Request a fresh reset link." };
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signOutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error("Could not sign out. Please try again.");
  }
  revalidatePath("/", "layout");
  redirect("/");
}

async function authenticatedClient() {
  if (!isSupabaseConfigured()) throw new Error("Supabase is not configured.");
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Please sign in again to continue.");
  return { supabase, user };
}

export async function saveTrackAction(input: unknown): Promise<{ ok: boolean; track?: TrackContent; error?: string }> {
  const parsed = trackSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || "Review the track details and try again." };
  const track = parsed.data;
  try {
    const { supabase } = await authenticatedClient();
    const { data: trackId, error } = await supabase.rpc("save_track_payload", { p_track: track });
    if (error || !trackId) return { ok: false, error: "Could not save this track. Your other tracks are unchanged." };
    const { data: payload, error: payloadError } = await supabase.rpc("get_track_payload", { p_track_id: trackId });
    if (payloadError || !payload) return { ok: false, error: "The track was saved, but could not be loaded again." };
    revalidatePath("/");
    return {
      ok: true,
      track: payload as TrackContent,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not save this track." };
  }
}

export async function deleteTrackAction(trackId: string): Promise<{ ok: boolean; error?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(trackId)) return { ok: false, error: "That track ID is invalid." };
  try {
    const { supabase } = await authenticatedClient();
    const { error } = await supabase.rpc("delete_track", { p_track_id: trackId });
    if (error) return { ok: false, error: "Could not delete the track. Please try again." };
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not delete the track." };
  }
}

export async function setTaskDoneAction(taskId: string, done: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(taskId)) return { ok: false, error: "That step ID is invalid." };
  try {
    const { supabase } = await authenticatedClient();
    const { error } = await supabase.rpc("set_task_done", { p_task_id: taskId, p_done: done });
    if (error) return { ok: false, error: "Could not update this step." };
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not update this step." };
  }
}

export async function setChallengeDoneAction(challengeId: string, done: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(challengeId)) return { ok: false, error: "That challenge ID is invalid." };
  try {
    const { supabase } = await authenticatedClient();
    const { error } = await supabase.rpc("set_challenge_done", { p_challenge_id: challengeId, p_done: done });
    if (error) return { ok: false, error: "Could not update this challenge." };
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not update this challenge." };
  }
}

export async function startStudySessionAction(trackId: string, moduleId?: string): Promise<{ ok: boolean; sessionId?: string; error?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(trackId) || (moduleId && !/^[0-9a-f-]{36}$/i.test(moduleId))) {
    return { ok: false, error: "Choose a valid track and module." };
  }
  try {
    const { supabase } = await authenticatedClient();
    const { data, error } = await supabase.rpc("start_study_session", {
      p_track_id: trackId,
      p_module_id: moduleId || null,
    });
    if (error || !data) return { ok: false, error: "Could not start a study session." };
    return { ok: true, sessionId: data };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not start a study session." };
  }
}

export async function endStudySessionAction(sessionId: string): Promise<{ ok: boolean; error?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return { ok: false, error: "That study session ID is invalid." };
  try {
    const { supabase } = await authenticatedClient();
    const { error } = await supabase.rpc("end_study_session", { p_session_id: sessionId });
    if (error) return { ok: false, error: "Could not end this study session." };
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not end this study session." };
  }
}

export async function updateProfileAction(formData: FormData): Promise<FormState> {
  const displayName = String(formData.get("displayName") || "").trim();
  const username = String(formData.get("username") || "").trim().toLowerCase();
  if (!displayName || displayName.length > 80) return { error: "Enter your name (up to 80 characters)." };
  if (!/^[A-Za-z0-9_]{3,24}$/.test(username)) return { error: "Username must be 3–24 characters using letters, numbers, and underscores." };
  try {
    const { supabase, user } = await authenticatedClient();
    const { error } = await supabase.from("profiles").update({ display_name: displayName, username }).eq("id", user.id);
    if (error) return { error: error.code === "23505" ? "That username is already taken." : "Could not update your profile." };
    revalidatePath("/");
    return { message: "Profile updated." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not update your profile." };
  }
}

export async function updateThemeAction(theme: "light" | "dark"): Promise<FormState> {
  if (theme !== "light" && theme !== "dark") return { error: "Choose a valid theme." };
  try {
    const { supabase, user } = await authenticatedClient();
    const { error } = await supabase.from("profiles").update({ theme }).eq("id", user.id);
    if (error) return { error: "Could not save your theme preference." };
    revalidatePath("/");
    return { message: "Theme saved." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save your theme." };
  }
}

export async function uploadAvatarAction(formData: FormData): Promise<{ ok: boolean; url?: string; error?: string }> {
  const file = formData.get("avatar");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "Choose a profile photo first." };
  if (file.size > 8 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return { ok: false, error: "Use a JPEG, PNG, or WebP image smaller than 8 MB." };
  }
  try {
    const { supabase, user } = await authenticatedClient();
    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: true });
    if (uploadError) return { ok: false, error: "Could not upload the profile photo. Please try again." };
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const { error: profileError } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", user.id);
    if (profileError) return { ok: false, error: "The image uploaded, but the profile could not be updated." };
    revalidatePath("/");
    return { ok: true, url: data.publicUrl };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not upload the profile photo." };
  }
}

export async function createShareAction(trackId: string): Promise<{ ok: boolean; url?: string; error?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(trackId)) return { ok: false, error: "Choose a valid track to share." };
  try {
    const { supabase } = await authenticatedClient();
    const { data: token, error: shareError } = await supabase.rpc("create_track_share", { p_track_id: trackId });
    if (shareError || !token) return { ok: false, error: "Could not create a share link. Please try again." };
    const base = getSiteUrl();
    revalidatePath("/");
    return { ok: true, url: new URL(`/share/${token}`, base).toString() };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not create a share link." };
  }
}

