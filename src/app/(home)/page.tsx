import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";
import { DashboardSkeleton } from "@/components/loading-states";
import { LandingPage } from "@/components/landing-page";
import { SharedProgress } from "@/components/shared-progress";
import { RetryableError } from "@/components/retryable-error";
import { decodeLegacyShare } from "@/lib/public-share";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseConfigStatus, getSupabaseSetupMessage } from "@/lib/supabase/env";
import { getSiteUrl } from "@/lib/site-url";
import type { Profile, TrackContent } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ share?: string | string[] }>;
}) {
  const params = await searchParams;
  const legacyToken = Array.isArray(params.share) ? params.share[0] : params.share;
  if (legacyToken) {
    const snapshot = decodeLegacyShare(legacyToken);
    return snapshot ? <SharedProgress snapshot={snapshot} /> : <main className="share-error"><h1>Link unavailable</h1><p>This progress snapshot is invalid or too large. Ask the owner to create a fresh link.</p></main>;
  }
  const configStatus = getSupabaseConfigStatus();
  if (!configStatus.configured) return <LandingPage setupMessage={getSupabaseSetupMessage()} />;

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError?.name === "AuthSessionMissingError" && !user) return <LandingPage />;
  if (authError) return <RetryableError title="We couldn’t verify your account" message="Your Supabase settings are present, but the account check failed. Please try again shortly." />;
  if (!user) return <LandingPage />;

  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AuthenticatedDashboard userId={user.id} />
    </Suspense>
  );
}

async function AuthenticatedDashboard({ userId }: { userId: string }) {
  const supabase = await createSupabaseServerClient();
  const [
    { data: profileRow, error: profileError },
    { data: trackPayload, error: tracksError },
    { data: shareRows, error: sharesError },
  ] = await Promise.all([
    supabase.from("profiles").select("id,username,display_name,email,avatar_path,theme").eq("id", userId).single(),
    supabase.rpc("list_user_tracks"),
    supabase.from("track_shares").select("id,track_id,token,snapshot,created_at").eq("owner_id", userId).order("created_at", { ascending: false }),
  ]);
  if (profileError || tracksError || sharesError || !profileRow || !trackPayload || !shareRows) {
    return <RetryableError title="Your workspace could not load" message="Check that the Supabase migration has been applied and that your account profile exists, then try again." />;
  }

  let avatarUrl: string | null = null;
  if (profileRow.avatar_path) avatarUrl = supabase.storage.from("avatars").getPublicUrl(profileRow.avatar_path).data.publicUrl;
  const profile: Profile = {
    id: profileRow.id,
    username: profileRow.username,
    displayName: profileRow.display_name,
    email: profileRow.email,
    avatarUrl,
    theme: profileRow.theme,
  };
  const siteUrl = getSiteUrl();
  const sharesByTrack = new Map<string, NonNullable<TrackContent["shares"]>>();
  for (const share of shareRows) {
    const snapshot = share.snapshot as { title?: string; modules?: Array<{ tasks?: Array<{ done: boolean }> }>; challenges?: Array<{ done: boolean }> };
    const taskCount = (snapshot.modules || []).reduce((count, module) => count + (module.tasks || []).length, 0) + (snapshot.challenges || []).length;
    const doneCount = (snapshot.modules || []).reduce((count, module) => count + (module.tasks || []).filter((task) => task.done).length, 0) + (snapshot.challenges || []).filter((task) => task.done).length;
    const records = sharesByTrack.get(share.track_id) || [];
    records.push({
      id: share.id,
      title: snapshot.title || "Progress snapshot",
      percent: taskCount ? Math.round(doneCount / taskCount * 100) : 0,
      url: `${siteUrl}/share/${share.token}`,
      createdAt: share.created_at,
    });
    sharesByTrack.set(share.track_id, records);
  }
  const tracks: TrackContent[] = (trackPayload as TrackContent[]).map((row) => ({
    ...row,
    shares: sharesByTrack.get(row.id) || [],
  }));
  return <Dashboard profile={profile} initialTracks={tracks} />;
}
