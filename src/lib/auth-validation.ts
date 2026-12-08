export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "support",
  "help",
  "root",
  "learningquest",
  "learning_quest",
  "moderator",
  "system",
  "null",
  "undefined",
]);

export function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

export function validateUsername(value: string) {
  const username = normalizeUsername(value);
  if (!username) return "Enter a username.";
  if (username.length < 3 || username.length > 24) {
    return "Username must be 3–24 characters.";
  }
  if (!/^[a-z0-9_]+$/.test(username)) {
    return "Use only letters, numbers, and underscores.";
  }
  if (RESERVED_USERNAMES.has(username)) {
    return "That username is reserved.";
  }
  return "";
}

export function usernameSuggestions(value: string) {
  const base = normalizeUsername(value).replace(/[^a-z0-9_]/g, "").replace(/^[_]+|[_]+$/g, "").slice(0, 14) || "learner";
  const suffixes = ["_27", "_dev", "_learn"];
  return suffixes.map((suffix) => `${base}${suffix}`.slice(0, 24)).filter((item, index, list) => list.indexOf(item) === index);
}

export function validateEmail(value: string) {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  if (email.length > 254) return "Email address is too long.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
  return "";
}

export function passwordStrength(value: string) {
  const common = ["password", "qwerty", "letmein", "welcome", "learningquest", "admin"];
  let score = 0;
  if (value.length >= 8) score++;
  if (value.length >= 12) score++;
  if (value.length >= 16) score++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;
  if (/(.)\1{2,}/.test(value) || /(?:012|123|234|345|456|567|678|789|987|876|765|654|543|432|321)/.test(value)) score--;
  if (common.some((item) => value.toLowerCase().includes(item))) score = 0;

  const normalized = Math.max(0, Math.min(4, score));
  const labels = ["Very weak", "Weak", "Fair", "Strong", "Very strong"];
  return { score: normalized, label: labels[normalized] };
}

export function validatePassword(value: string) {
  if (!value) return "Enter a password.";
  if (value.length < 12) return "Use at least 12 characters.";
  if (value.length > 128) return "Password must be 128 characters or fewer.";
  if (passwordStrength(value).score < 2) return "Choose a less predictable password.";
  return "";
}

export function generatePassword() {
  const alphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const symbolAlphabet = "!@#$%&*?";
  const randomIndex = (maximum: number) => {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return values[0] % maximum;
  };

  const groups = [
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "abcdefghijkmnopqrstuvwxyz",
    "23456789",
    symbolAlphabet,
  ];
  const characters = groups.map((group) => group[randomIndex(group.length)]);
  const all = alphabet + symbolAlphabet;
  while (characters.length < 16) characters.push(all[randomIndex(all.length)]);

  for (let index = characters.length - 1; index > 0; index--) {
    const swapIndex = randomIndex(index + 1);
    [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
  }
  return characters.join("");
}

export function safeRedirectTarget(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  return value;
}
