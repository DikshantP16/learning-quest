import { AuthForm } from "@/components/auth-form";
import { getSupabaseSetupMessage } from "@/lib/supabase/env";

export default function ForgotPasswordPage() {
  return <main className="auth-page auth-reset"><section className="auth-form-side"><AuthForm mode="reset-request" setupMessage={getSupabaseSetupMessage()} /></section></main>;
}
