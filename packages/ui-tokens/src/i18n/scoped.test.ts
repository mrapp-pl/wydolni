import { describe, expect, it } from "vitest";
import { createScopedT } from "./scoped-client";
import { pickMessages } from "./scoped";
import { t } from "./index";

describe("pickMessages + createScopedT", () => {
  it("daje te same teksty co globalne t() dla wybranych prefiksów", () => {
    const st = createScopedT(pickMessages(["badge", "plany.resolution"]));
    expect(st("badge.copy")).toBe(t("badge.copy"));
    expect(st("plany.resolution.summaryOk", { weeks: 3, km: "10" })).toBe(t("plany.resolution.summaryOk", { weeks: 3, km: "10" }));
  });
  it("zwraca tylko wybrane poddrzewa", () => {
    expect(Object.keys(pickMessages(["badge"]))).toEqual(["badge"]);
    expect(createScopedT(pickMessages(["badge"]))("nav.today")).toBe("nav.today");
  });
  it("rzuca na nieistniejącym prefiksie", () => {
    expect(() => pickMessages(["nie.ma.takiego"])).toThrow();
  });
});
