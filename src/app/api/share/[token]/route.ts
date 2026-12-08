import { createClient } from "@supabase/supabase-js";
import { parsePublicShare } from "@/lib/public-share";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Live sharing is unavailable." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const { token } = await params;
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!.trim(),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { data, error } = await supabase.rpc("get_public_share", { p_token: token });

  if (error) {
    console.error("Could not refresh public share", error);
    return Response.json({ error: "Could not refresh shared progress." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (!data) {
    return Response.json({ error: "Shared progress was not found." }, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const snapshot = parsePublicShare(data);
  if (!snapshot) {
    console.error("Public share returned an invalid snapshot");
    return Response.json({ error: "Shared progress could not be read." }, {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (!snapshot.avatarUrl && typeof data === "object" && data !== null && "avatarPath" in data && typeof data.avatarPath === "string") {
    snapshot.avatarUrl = supabase.storage.from("avatars").getPublicUrl(data.avatarPath).data.publicUrl;
  }

  return Response.json(snapshot, { headers: { "Cache-Control": "no-store" } });
}
