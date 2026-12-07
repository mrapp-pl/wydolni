import { describe, expect, it } from "vitest";
import { pl } from "./pl";

// The phone names the monthly sheet the same way as the web "Your data" card.
describe("export wording on phone and web", () => {
  it("uses one title for the monthly XLSX", () => {
    expect(pl.nutrition.export.title).toBe(pl.settings.data.export.more.xlsxTitle);
  });
  it("points the phone settings to the Jedzenie tab for the sheet", () => {
    expect(pl.settings.data.export.more.phoneHint).toContain("Jedzenie");
    expect(pl.settings.data.export.more.phoneHint).toContain("XLSX");
  });
});
