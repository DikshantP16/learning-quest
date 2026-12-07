import { afterEach, describe, expect, it } from "vitest";
import { getSiteUrl } from "./site-url";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("getSiteUrl", () => {
  it("uses localhost by default in development", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_ENV;

    expect(getSiteUrl()).toBe("http://localhost:3000");
  });

  it("uses the current Vercel deployment URL for previews", () => {
    process.env.VERCEL_ENV = "preview";
    process.env.VERCEL_URL = "learning-quest-git-feature.vercel.app";
    process.env.NEXT_PUBLIC_SITE_URL = "https://learning-quest.vercel.app";

    expect(getSiteUrl()).toBe("https://learning-quest-git-feature.vercel.app");
  });

  it("prefers the configured canonical URL for production", () => {
    process.env.VERCEL_ENV = "production";
    process.env.NEXT_PUBLIC_SITE_URL = "https://learning-quest.example";

    expect(getSiteUrl()).toBe("https://learning-quest.example");
  });

  it("falls back to the Vercel production hostname", () => {
    process.env.VERCEL_ENV = "production";
    delete process.env.NEXT_PUBLIC_SITE_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "learning-quest.vercel.app";

    expect(getSiteUrl()).toBe("https://learning-quest.vercel.app");
  });

  it("rejects insecure or missing production URLs", () => {
    process.env.VERCEL_ENV = "production";
    process.env.NEXT_PUBLIC_SITE_URL = "http://learning-quest.example";
    expect(() => getSiteUrl()).toThrow();

    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_URL;
    expect(() => getSiteUrl()).toThrow();
  });
});
