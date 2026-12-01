import { describe, expect, it } from "vitest";
import { isCurrentPath } from "./nav-path";

describe("isCurrentPath", () => {
  it("rozpoznaje adres i podstrony", () => {
    expect(isCurrentPath("/blog", "/blog")).toBe(true);
    expect(isCurrentPath("/blog/wpis", "/blog")).toBe(true);
    expect(isCurrentPath("/blog/", "/blog")).toBe(true);
  });
  it("nie myli podobnych przedrostków", () => {
    expect(isCurrentPath("/blogi", "/blog")).toBe(false);
    expect(isCurrentPath("/katalog", "/kalkulatory")).toBe(false);
  });
  it("tryb exact pomija podstrony", () => {
    expect(isCurrentPath("/app/plan", "/app", { exact: true })).toBe(false);
    expect(isCurrentPath("/app", "/app", { exact: true })).toBe(true);
  });
  it("ignoruje zapytanie i hash", () => {
    expect(isCurrentPath("/blog?x=1", "/blog")).toBe(true);
  });
});
