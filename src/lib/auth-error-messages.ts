type AuthErrorDetails = {
  code?: string | null;
  message?: string | null;
};

export function getSignInErrorMessage(code?: string | null) {
  if (code === "email_not_confirmed") {
    return "Please confirm your email before signing in. Check your inbox or resend the confirmation email.";
  }
  return "The username/email or password is incorrect. Check your details or reset your password.";
}

export function getSignUpErrorMessage(error: AuthErrorDetails) {
  const code = error.code?.toLowerCase();
  const message = error.message?.toLowerCase() || "";

  if (code === "signup_disabled" || code === "email_provider_disabled") {
    return "New account creation is currently unavailable. Please contact support.";
  }
  if (code === "email_address_invalid" || code === "email_address_not_authorized") {
    return "This email address cannot be used. Check it for mistakes or try another address.";
  }
  if (code === "weak_password") {
    return "Choose a stronger password with at least 12 characters.";
  }
  if (code === "over_email_send_rate_limit") {
    return "Too many confirmation emails were requested. Wait a few minutes, then try again.";
  }
  if (
    code === "email_exists" ||
    code === "user_already_exists" ||
    message.includes("already registered") ||
    message.includes("email_exists")
  ) {
    return "This email may already be registered. Try signing in or resetting your password. If it is a new address, check it and try again.";
  }
  if (message.includes("username") && (message.includes("taken") || message.includes("duplicate") || message.includes("unique"))) {
    return "That username was just claimed. Choose another username and try again.";
  }
  return "We couldn't create your account. Check your details and try again. If you may already have an account, sign in or reset your password.";
}
