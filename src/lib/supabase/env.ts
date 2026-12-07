const requiredSettings = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
] as const;

function isPublishableKey(value: string) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true;

  const parts = value.split(".");
  if (parts.length !== 3 || parts.some((part) => !part)) return false;

  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "=")));
    return claims.role === "anon";
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus() {
  const missing: string[] = [];
  const invalid: string[] = [];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url) {
    missing.push(requiredSettings[0]);
  } else {
    try {
      const parsed = new URL(url);
      if (
        !["http:", "https:"].includes(parsed.protocol) ||
        !parsed.hostname ||
        parsed.hostname.toLowerCase().includes("your-project-ref")
      ) {
        invalid.push(requiredSettings[0]);
      }
    } catch {
      invalid.push(requiredSettings[0]);
    }
  }

  if (!publishableKey) {
    missing.push(requiredSettings[1]);
  } else if (!isPublishableKey(publishableKey)) {
    invalid.push(requiredSettings[1]);
  }

  return { configured: missing.length === 0 && invalid.length === 0, missing, invalid };
}

export function getSupabaseConfigMessage() {
  const { missing, invalid } = getSupabaseConfigStatus();
  const messages: string[] = [];

  if (missing.length) {
    messages.push(`Missing required setting${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}`);
  }
  if (invalid.length) {
    messages.push(`Invalid setting${invalid.length === 1 ? "" : "s"}: ${invalid.join(", ")}`);
  }

  return `Cloud accounts are unavailable. ${messages.join(". ")}.`;
}

export function getSupabaseSetupMessage() {
  return getSupabaseConfigStatus().configured ? undefined : getSupabaseConfigMessage();
}

export function isSupabaseConfigured() {
  return getSupabaseConfigStatus().configured;
}

export function hasAdminKey() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}
