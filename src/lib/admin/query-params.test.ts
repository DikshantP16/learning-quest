import { describe, expect, it } from "vitest";
import {
  buildAdminHref,
  parseAdminDate,
  parseAdminPage,
  parseAdminPageSize,
} from "./query-params";

describe("admin query parameters", () => {
  it("accepts valid calendar dates and rejects malformed dates", () => {
    expect(parseAdminDate("2024-02-29")).toBe("2024-02-29");
    expect(parseAdminDate("2023-02-29")).toBeNull();
    expect(parseAdminDate("2024/02/29")).toBeNull();
  });

  it("bounds pagination values to supported inputs", () => {
    expect(parseAdminPage("3")).toBe(3);
    expect(parseAdminPage("0")).toBe(1);
    expect(parseAdminPageSize("100")).toBe(100);
    expect(parseAdminPageSize("999")).toBe(25);
  });

  it("keeps active filters in pagination links and omits empty values", () => {
    expect(buildAdminHref("/admin/users", { q: "lee & co", role: null, pageSize: 25 }, 2))
      .toBe("/admin/users?q=lee+%26+co&pageSize=25&page=2");
  });
});
