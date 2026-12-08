import { createClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { SharedProgress } from "@/components/shared-progress";
import { RetryableError } from "@/components/retryable-error";
import { parsePublicShare } from "@/lib/public-share";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default async function PublicSharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isSupabaseConfigured()) return <main className="share-error"><h1>Link unavailable</h1><p>Cloud sharing is not configured for this deployment.</p></main>;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!.trim(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await supabase.rpc("get_public_share", { p_token: token });
  if (error) return <RetryableError title="Shared progress could not load" message="There was a problem loading this snapshot. Please try again." />;
  if (!data) notFound();
  const snapshot = parsePublicShare(data);
  if (!snapshot) notFound();
  if (!snapshot.avatarUrl && typeof data === "object" && data !== null && "avatarPath" in data && typeof data.avatarPath === "string") {
    snapshot.avatarUrl = supabase.storage.from("avatars").getPublicUrl(data.avatarPath).data.publicUrl;
  }
  return <SharedProgress key={token} snapshot={snapshot} token={token} />;
}
