import { describe, expect, it } from "vitest";
import {
  generatePassword,
  normalizeUsername,
  passwordStrength,
  safeRedirectTarget,
  usernameSuggestions,
  validateEmail,
  validatePassword,
  validateUsername,
} from "./auth-validation";

describe("auth validation", () => {
  it("normalizes and validates usernames", () => {
    expect(normalizeUsername("  Dikshant_27  ")).toBe("dikshant_27");
    expect(validateUsername("dikshant_27")).toBe("");
    expect(validateUsername("ab")).not.toBe("");
    expect(validateUsername("dik.shant")).not.toBe("");
    expect(validateUsername("admin")).toBe("That username is reserved.");
  });

  it("creates bounded username suggestions", () => {
    const suggestions = usernameSuggestions("Dikshant!");
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.every((item) => item.length <= 24)).toBe(true);
    expect(suggestions.every((item) => /^[a-z0-9_]{3,24}$/.test(item))).toBe(true);
  });

  it("validates email addresses without accepting whitespace", () => {
    expect(validateEmail(" learner@example.com ")).toBe("");
    expect(validateEmail("learner@localhost")).not.toBe("");
  });

  it("rejects weak passwords and accepts strong passwords", () => {
    expect(validatePassword("Password")).not.toBe("");
    expect(validatePassword("Password123")).not.toBe("");
    expect(validatePassword("correct-horse-battery-staple!")).toBe("");
  });

  it("detects repeated patterns and common phrases", () => {
    expect(passwordStrength("aaaaaaaaaaaa").score).toBeLessThan(2);
    expect(passwordStrength("LearningQuest123").score).toBe(0);
  });

  it("generates a 16-character cryptographic password", () => {
    const password = generatePassword();
    expect(password).toHaveLength(16);
    expect(/[A-Z]/.test(password)).toBe(true);
    expect(/[a-z]/.test(password)).toBe(true);
    expect(/[0-9]/.test(password)).toBe(true);
    expect(/[^A-Za-z0-9]/.test(password)).toBe(true);
  });

  it("allows only safe local redirect targets", () => {
    expect(safeRedirectTarget("/dashboard")).toBe("/dashboard");
    expect(safeRedirectTarget("//evil.example")).toBe("/");
    expect(safeRedirectTarget("/\\evil.example")).toBe("/");
    expect(safeRedirectTarget("https://evil.example")).toBe("/");
  });
});
