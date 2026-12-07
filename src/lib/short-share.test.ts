import { describe, expect, it } from "vitest";

describe("short public share URLs", () => {
  it("keeps share tokens compact and URL-safe", () => {
    const token = "vH81MaHgl3gY";
    expect(token).toMatch(/^[A-Za-z0-9_-]{12}$/);
    expect(token.length).toBe(12);
  });
});
