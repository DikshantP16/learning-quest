import { describe, expect, it } from "vitest";
import { hasAdminPermission, hasAdminPermissions } from "./permissions";

describe("admin permissions", () => {
  it("allows administrators and limits testers to explicitly granted access", () => {
    expect(hasAdminPermission("admin", [], "roles.manage")).toBe(true);
    expect(hasAdminPermission("tester", ["users.read"], "users.read")).toBe(true);
    expect(hasAdminPermission("tester", ["users.read"], "users.delete")).toBe(false);
  });

  it("does not grant access to data categories a tester lacks", () => {
    const testerPermissions = ["users.read", "tracks.read"];
    expect(hasAdminPermission("tester", testerPermissions, "progress.read")).toBe(false);
    expect(hasAdminPermission("tester", testerPermissions, "shares.read")).toBe(false);
  });

  it("requires every permission needed by a combined data view", () => {
    expect(hasAdminPermissions("tester", ["users.read", "tracks.read"], ["users.read", "tracks.read"])).toBe(true);
    expect(hasAdminPermissions("tester", ["users.read"], ["users.read", "shares.read"])).toBe(false);
  });
});
