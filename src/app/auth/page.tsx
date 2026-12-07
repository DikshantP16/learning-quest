import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { getSupabaseSetupMessage } from "@/lib/supabase/env";
import { safeRedirectTarget } from "@/lib/auth-validation";

export const metadata: Metadata = { title: "Account" };

export default async function AuthPage({ searchParams }: {
  searchParams: Promise<{ mode?: string | string[]; confirmed?: string | string[]; next?: string | string[] }>;
}) {
  const params = await searchParams;
  const mode = params.mode === "signup" ? "signup" : "login";
  const confirmed = params.confirmed === "1";
  const nextValue = Array.isArray(params.next) ? params.next[0] : params.next;
  const next = safeRedirectTarget(nextValue || null);
  return (
    <main className="auth-page">
      <section className="auth-art">
        <Link className="brand auth-brand" href="/"><span className="brand-mark">✓</span><span>Learning Quest</span></Link>
        <div className="auth-art-copy">
          <h2>Every goal deserves a quest.</h2>
          <p>Turn a big learning ambition into clear steps you can complete, track, and share.</p>
        </div>
        <div className="auth-art-foot">Choose a goal. Build your path. Keep moving.</div>
      </section>
      <section className="auth-form-side">
        <AuthForm mode={mode} confirmed={confirmed} setupMessage={getSupabaseSetupMessage()} next={next} />
      </section>
    </main>
  );
}
