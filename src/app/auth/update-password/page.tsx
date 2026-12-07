import { AuthForm } from "@/components/auth-form";
import { getSupabaseSetupMessage } from "@/lib/supabase/env";

export default function UpdatePasswordPage() {
  return <main className="auth-page auth-reset"><section className="auth-form-side"><AuthForm mode="reset-password" setupMessage={getSupabaseSetupMessage()} /></section></main>;
}
