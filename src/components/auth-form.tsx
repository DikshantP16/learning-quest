"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Copy, RefreshCw } from "lucide-react";
import {
  checkUsernameAction,
  resendSignupVerificationAction,
  requestPasswordResetAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
} from "@/app/actions";
import {
  generatePassword,
  passwordStrength,
  validatePassword,
  validateUsername,
  usernameSuggestions as getUsernameSuggestions,
} from "@/lib/auth-validation";
import { AvatarCropper } from "./avatar-cropper";
import { DelayedFeedback, LoadingSpinner, PendingLabel } from "./loading-feedback";

type Mode = "login" | "signup" | "reset-request" | "reset-password";

export function AuthForm({ mode, confirmed = false, setupMessage, next = "/" }: { mode: Mode; confirmed?: boolean; setupMessage?: string; next?: string }) {
  const [loginState, loginAction, loginPending] = useActionState(signInAction, {});
  const [signupState, signupAction, signupPending] = useActionState(signUpAction, {});
  const [resetState, resetAction, resetPending] = useActionState(requestPasswordResetAction, {});
  const [updateState, updateAction, updatePending] = useActionState(updatePasswordAction, {});
  const [resendState, resendAction, resendPending] = useActionState(resendSignupVerificationAction, {});
  const [image, setImage] = useState("");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [avatarInfo, setAvatarInfo] = useState<{ name: string; size: number } | null>(null);
  const [photoToCrop, setPhotoToCrop] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [suggestedPassword, setSuggestedPassword] = useState("");
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid" | "reserved" | "unavailable">("idle");
  const [usernameAlternatives, setUsernameAlternatives] = useState<string[]>([]);
  const [usernameServerErrorCleared, setUsernameServerErrorCleared] = useState(false);
  const [clientValidationError, setClientValidationError] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const usernameTimerRef = useRef<number | null>(null);
  const usernameCheckIdRef = useRef(0);

  useEffect(() => {
    return () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview); };
  }, [avatarPreview]);

  useEffect(() => {
    return () => {
      usernameCheckIdRef.current += 1;
      if (usernameTimerRef.current) window.clearTimeout(usernameTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!resendSeconds) return;
    const timer = window.setTimeout(() => setResendSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  function updateUsername(value: string) {
    const requestId = ++usernameCheckIdRef.current;
    setUsername(value);
    setUsernameAlternatives([]);
    setUsernameServerErrorCleared(true);
    setClientValidationError("");
    if (usernameTimerRef.current) window.clearTimeout(usernameTimerRef.current);
    if (!value) {
      setUsernameStatus("idle");
      return;
    }
    const validationError = validateUsername(value);
    if (validationError) {
      setUsernameStatus(validationError.includes("reserved") ? "reserved" : "invalid");
      if (!validationError.includes("reserved")) {
        setUsernameAlternatives(getUsernameSuggestions(value).filter((item) => item !== value));
      }
      return;
    }
    setUsernameStatus("checking");
    usernameTimerRef.current = window.setTimeout(async () => {
      try {
        const result = await checkUsernameAction(value);
        if (requestId !== usernameCheckIdRef.current) return;
        setUsernameStatus(result.status);
        setUsernameAlternatives(result.suggestions || []);
      } catch {
        if (requestId === usernameCheckIdRef.current) setUsernameStatus("unavailable");
      }
    }, 400);
  }

  function choosePhoto(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setPhotoError("Choose a JPEG, PNG, or WebP photo smaller than 8 MB.");
      return;
    }
    setPhotoError("");
    setPhotoToCrop(file);
    setImage(URL.createObjectURL(file));
  }

  function submitSignup(formData: FormData) {
    setClientValidationError("");
    const passwordError = validatePassword(password);
    if (passwordError) {
      setClientValidationError(passwordError);
      return;
    }
    if (password !== confirmPassword) {
      setClientValidationError("Passwords do not match. Re-enter your password confirmation.");
      return;
    }
    const usernameError = validateUsername(username);
    if (usernameError) {
      setClientValidationError(usernameError);
      return;
    }
    if (usernameStatus === "checking") {
      setClientValidationError("Please wait for the username availability check to finish.");
      return;
    }
    if (usernameStatus === "taken" || usernameStatus === "reserved") {
      setClientValidationError("Choose an available username before creating your account.");
      return;
    }
    setUsernameServerErrorCleared(false);
    if (avatar) formData.set("avatar", avatar, avatar.name);
    signupAction(formData);
  }

  function generateSuggestion() {
    const generated = generatePassword();
    setSuggestedPassword(generated);
  }

  async function copySuggestion() {
    if (!suggestedPassword) return;
    try {
      await navigator.clipboard.writeText(suggestedPassword);
    } catch {
      // Clipboard permission is optional; the password remains visible and selectable.
    }
  }

  function passwordStrengthView() {
    const result = passwordStrength(password);
    return (
      <div className="password-strength" aria-live="polite">
        <div className="password-strength-bars" aria-hidden="true">
          {[1, 2, 3, 4].map((level) => <span key={level} className={level <= result.score ? `active score-${result.score}` : ""} />)}
        </div>
        <small>{password ? result.label : "Use 12 or more characters"}</small>
      </div>
    );
  }

  const state = mode === "login" ? loginState : mode === "signup" ? signupState : mode === "reset-request" ? resetState : updateState;
  const pending = mode === "login" ? loginPending : mode === "signup" ? signupPending : mode === "reset-request" ? resetPending : updatePending;
  const submitLabel = mode === "signup" ? "Create account →" : mode === "login" ? "Sign in →" : mode === "reset-request" ? "Send reset link →" : "Update password →";
  const pendingLabel = mode === "signup" ? "Creating account…" : mode === "login" ? "Signing in…" : mode === "reset-request" ? "Sending reset link…" : "Updating password…";

  return (
    <>
      <form className="auth-form" aria-busy={pending || undefined} action={mode === "login" ? loginAction : mode === "signup" ? submitSignup : mode === "reset-request" ? resetAction : updateAction}>
        {mode === "login" && <input type="hidden" name="next" value={next} />}
        <Link className="auth-home-link" href="/">← Back to Learning Quest</Link>
        <div className="eyebrow">{mode === "signup" ? "YOUR NEXT CHAPTER" : mode === "login" ? "WELCOME BACK" : "ACCOUNT SECURITY"}</div>
        <h1>{mode === "signup" ? "Create your account" : mode === "login" ? "Sign in to Learning Quest" : mode === "reset-request" ? "Reset your password" : "Choose a new password"}</h1>
        <p className="auth-sub">{mode === "signup" ? "A little structure goes a long way." : mode === "login" ? "Pick up right where you left off." : mode === "reset-request" ? "We’ll send a secure reset link if an account matches." : "Choose a strong password with 12–128 characters."}</p>
        {confirmed && <p className="form-success" role="status">Your email is confirmed. Sign in to continue.</p>}

        {mode === "signup" && <>
          <div className="field"><label htmlFor="displayName">Your name</label><input id="displayName" name="displayName" autoComplete="name" maxLength={80} placeholder="e.g. Alex Morgan" aria-invalid={Boolean(signupState.fieldErrors?.displayName)} aria-describedby={signupState.fieldErrors?.displayName ? "displayName-error" : undefined} required />{signupState.fieldErrors?.displayName && <p id="displayName-error" className="field-error">{signupState.fieldErrors.displayName}</p>}</div>
          <div className="field"><label htmlFor="username">Username</label><input id="username" name="username" value={username} onChange={(event) => updateUsername(event.target.value)} autoComplete="username" minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" placeholder="Choose a unique username" aria-invalid={usernameStatus === "taken" || usernameStatus === "invalid" || usernameStatus === "reserved" || Boolean(signupState.fieldErrors?.username && !usernameServerErrorCleared)} aria-describedby={signupState.fieldErrors?.username && !usernameServerErrorCleared ? "username-feedback username-error" : "username-feedback"} required /><div id="username-feedback" className={`username-feedback ${usernameStatus}`} aria-live="polite" aria-busy={usernameStatus === "checking" || undefined}>
            {usernameStatus === "checking" && <><span className="sr-only">Checking availability…</span><DelayedFeedback aria-hidden="true"><LoadingSpinner />Checking availability…</DelayedFeedback></>}
            {usernameStatus === "available" && "✓ Username available"}
            {usernameStatus === "taken" && "Username already taken"}
            {usernameStatus === "invalid" && "Use 3–24 letters, numbers, or underscores"}
            {usernameStatus === "reserved" && "That username is reserved"}
            {usernameStatus === "unavailable" && "We couldn't check that username. We'll try again when you submit."}
          </div>{signupState.fieldErrors?.username && !usernameServerErrorCleared && <p id="username-error" className="field-error">{signupState.fieldErrors.username}</p>}{usernameStatus === "taken" && usernameAlternatives.length > 0 && <div className="username-suggestions"><span>Try:</span>{usernameAlternatives.map((suggestion) => <button type="button" key={suggestion} onClick={() => updateUsername(suggestion)}>{suggestion}</button>)}</div>}</div>
          <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" aria-invalid={Boolean(signupState.fieldErrors?.email)} aria-describedby={signupState.fieldErrors?.email ? "email-error" : undefined} required />{signupState.fieldErrors?.email && <p id="email-error" className="field-error">{signupState.fieldErrors.email}</p>}</div>
          <div className="field"><label htmlFor="signup-avatar">Profile photo <span>(optional)</span></label><div className="avatar-picker">
            <span className="avatar-picker-preview">{avatarPreview ? <img src={avatarPreview} alt="Selected profile preview" /> : <span>+</span>}</span>
            <span className="avatar-picker-copy"><strong>{avatar ? "Photo selected" : "Add a profile photo"}</strong><small>{avatarInfo ? `${avatarInfo.name} · ${avatarInfo.size >= 1024 * 1024 ? `${(avatarInfo.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(avatarInfo.size / 1024))} KB`}` : "Upload, crop, and confirm. Shown on your dashboard and shared snapshots."}</small></span>
            <input id="signup-avatar" className="sr-only avatar-picker-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const input = event.currentTarget; choosePhoto(input.files?.[0]); input.value = ""; }} />
            <label htmlFor="signup-avatar" className="avatar-picker-action">{avatar ? "Change" : "Add"}</label>
          </div>{photoError && <p className="form-error" role="alert">{photoError}</p>}</div>
        </>}
        {mode === "login" && <div className="field"><label htmlFor="identifier">Username or email</label><input id="identifier" name="identifier" autoComplete="username" placeholder="Your username or email" required /></div>}
        {mode === "reset-request" && <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></div>}
        {(mode === "signup" || mode === "login" || mode === "reset-password") && <div className="field"><label htmlFor="password">Password</label><div className="password-input"><input id="password" name="password" value={password} onChange={(event) => { setPassword(event.target.value); setClientValidationError(""); }} type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "login" ? undefined : 12} maxLength={128} placeholder={mode === "login" ? "Your password" : "At least 12 characters"} aria-invalid={Boolean(mode === "signup" && signupState.fieldErrors?.password)} aria-describedby={mode !== "login" ? signupState.fieldErrors?.password ? "password-feedback password-error" : "password-feedback" : undefined} required /><button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff /> : <Eye />}</button></div>{mode !== "login" && <div id="password-feedback">{passwordStrengthView()}<small className="password-help">Use a unique password. Avoid personal details and common phrases.</small></div>}{mode === "signup" && signupState.fieldErrors?.password && <p id="password-error" className="field-error">{signupState.fieldErrors.password}</p>}</div>}
        {(mode === "signup" || mode === "reset-password") && <div className="field"><label htmlFor="confirmPassword">Confirm password</label><div className="password-input"><input id="confirmPassword" name="confirmPassword" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" maxLength={128} placeholder="Repeat your password" aria-invalid={Boolean(signupState.fieldErrors?.confirmPassword) || (confirmPassword.length > 0 && confirmPassword !== password)} aria-describedby="confirm-password-feedback" required /><button type="button" className="password-toggle" aria-label={showConfirmPassword ? "Hide confirmation" : "Show confirmation"} onClick={() => setShowConfirmPassword((value) => !value)}>{showConfirmPassword ? <EyeOff /> : <Eye />}</button></div><div id="confirm-password-feedback" className={`password-match ${confirmPassword && confirmPassword === password ? "matched" : ""}`}>{confirmPassword && (confirmPassword === password ? "✓ Passwords match" : "Passwords do not match")}</div>{signupState.fieldErrors?.confirmPassword && <p className="field-error">{signupState.fieldErrors.confirmPassword}</p>}</div>}

        {(mode === "signup" || mode === "reset-password") && <div className="password-generator">
          <div><strong>Password suggestion</strong><small>Generated locally with cryptographic randomness</small></div>
          {suggestedPassword && <code>{suggestedPassword}</code>}
          <div className="password-generator-actions">
            <button type="button" className="text-button" onClick={generateSuggestion}><RefreshCw /> Generate another</button>
            {suggestedPassword && <><button type="button" className="text-button" onClick={copySuggestion}><Copy /> Copy</button><button type="button" className="text-button" onClick={() => { setPassword(suggestedPassword); setConfirmPassword(""); }}>Use password</button></>}
          </div>
        </div>}

        {mode === "login" && <div className="auth-forgot"><Link href="/auth/forgot-password">Forgot password?</Link></div>}
        {(clientValidationError || state.error || setupMessage) && <p className="form-error" role="alert">{clientValidationError || state.error || setupMessage}</p>}
        {state.message && <p className="form-success" role="status">{state.message}</p>}
        <button className="btn btn-primary auth-submit" disabled={pending} aria-busy={pending || undefined} aria-label={pending ? pendingLabel : undefined}><PendingLabel pending={pending} label={pendingLabel}>{submitLabel}</PendingLabel></button>
        {mode === "login" && <div className="auth-switch">New to Learning Quest? <Link href="/auth?mode=signup">Create an account</Link></div>}
        {mode === "signup" && <div className="auth-switch">Already have an account? <Link href="/auth?mode=login">Sign in</Link></div>}
        {(mode === "reset-request" || mode === "reset-password") && <div className="auth-switch"><Link href="/auth?mode=login">Back to sign in</Link></div>}
        {mode === "signup" && <p className="auth-notice">Passwords are managed securely by Supabase Auth. Your private tracks are protected by database access policies.</p>}
      </form>
      {mode === "signup" && signupState.destinationEmail && <form className="resend-verification" action={resendAction} aria-busy={resendPending || undefined} onSubmit={() => setResendSeconds(60)}><input type="hidden" name="email" value={signupState.destinationEmail} /><button type="submit" className="text-button" disabled={resendPending || resendSeconds > 0} aria-busy={resendPending || undefined} aria-label={resendPending ? "Sending verification email…" : undefined}><PendingLabel pending={resendPending} label="Sending…">{resendSeconds > 0 ? `Resend available in ${resendSeconds}s` : "Resend verification email"}</PendingLabel></button>{resendState.message && <p className="form-success" role="status">{resendState.message}</p>}{resendState.error && <p className="form-error" role="alert">{resendState.error}</p>}</form>}
      {image && photoToCrop && <AvatarCropper image={image} fileName={photoToCrop.name} fileSize={photoToCrop.size} onCancel={() => { URL.revokeObjectURL(image); setImage(""); setPhotoToCrop(null); }} onSave={(file) => { setAvatar(file); setAvatarInfo({ name: photoToCrop.name, size: photoToCrop.size }); setAvatarPreview(URL.createObjectURL(file)); URL.revokeObjectURL(image); setImage(""); setPhotoToCrop(null); }} />}
    </>
  );
}
