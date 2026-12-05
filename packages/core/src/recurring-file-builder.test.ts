import { describe, expect, it } from "vitest";
import { parseRecurringRun } from "./recurring-runs";
import { buildRecurringFile, EMPTY_RECURRING_FORM, recurringSlug } from "./recurring-file-builder";

const valid = {
  ...EMPTY_RECURRING_FORM,
  name: "Bieg Przykładowy",
  city: "Gdańsk",
  weekday: "6",
  time: "09:00",
  startPlace: "Park Miejski, główna brama",
  sourceUrl: "https://organizator.example/",
};

describe("buildRecurringFile", () => {
  it("returns a file that passes parseRecurringRun, named after the id", () => {
    const r = buildRecurringFile(valid, "2026-12-05");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.filename).toBe("bieg-przykladowy-gdansk.json");
    const parsed = parseRecurringRun(JSON.parse(r.json));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.run).toMatchObject({ weekday: 6, time: "09:00", checkedAt: "2026-12-05", free: true });
    expect(r.json.endsWith("\n")).toBe(true);
  });

  it("reports a missing or non-https source", () => {
    for (const sourceUrl of ["", "http://organizator.example/", "organizator"]) {
      const r = buildRecurringFile({ ...valid, sourceUrl }, "2026-12-05");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.sourceUrl).toContain("https://");
    }
  });

  it("rejects weekday outside 1–7 and a bad time, per field", () => {
    for (const weekday of ["", "0", "8", "x"]) {
      const r = buildRecurringFile({ ...valid, weekday }, "2026-12-05");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.weekday).toBeTruthy();
    }
    const bad = buildRecurringFile({ ...valid, time: "25:99" }, "2026-12-05");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.time).toContain("GG:MM");
  });

  it("refuses contact data in free text and requires the required fields", () => {
    const r = buildRecurringFile({ ...valid, startPlace: "Park, tel. 600 700 800" }, "2026-12-05");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.startPlace).toMatch(/kontakt/);
    const empty = buildRecurringFile(EMPTY_RECURRING_FORM, "2026-12-05");
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(Object.keys(empty.errors)).toEqual(expect.arrayContaining(["name", "city", "weekday", "time", "startPlace", "sourceUrl"]));
  });

  it("keeps the free flag", () => {
    const r = buildRecurringFile({ ...valid, free: false }, "2026-12-05");
    expect(r.ok && JSON.parse(r.json).free).toBe(false);
  });
});

describe("recurringSlug", () => {
  it("transliterates and appends the city only when missing", () => {
    expect(recurringSlug("Parkrun Łódź", "Łódź")).toBe("parkrun-lodz");
    expect(recurringSlug("Sobotni bieg", "Kraków")).toBe("sobotni-bieg-krakow");
  });
});
