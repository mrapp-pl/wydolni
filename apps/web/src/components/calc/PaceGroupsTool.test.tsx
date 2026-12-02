import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { PaceGroupsTool } from "./PaceGroupsTool";
import { TOOLS } from "@/lib/tools";

describe("narzędzie „Grupy tempa”", () => {
  it("na starcie pokazuje pole listy, pusty stan i zdanie o prywatności", () => {
    const html = renderToStaticMarkup(<PaceGroupsTool />);
    expect(html).toContain("<textarea");
    expect(html).toContain(t("calc.paceGroups.empty"));
    expect(html).toContain(t("calc.paceGroups.privacy"));
  });

  it("pusty stan nie pokazuje przycisków wydruku i kopiowania", () => {
    const html = renderToStaticMarkup(<PaceGroupsTool />);
    expect(html).not.toContain(t("calc.paceGroups.copy"));
  });

  it("jest linkowane z huba narzędzi", () => {
    expect(TOOLS.find((x) => x.key === "paceGroups")?.slug).toBe("grupy-tempa");
  });

  it("teksty nie obiecują wysyłki ani zapisu imion", () => {
    expect(t("calc.paceGroups.privacy")).toMatch(/nie wysyłamy/i);
  });

  it("podsumowanie odmienia osoby i grupy (1, 2, 5, 22)", () => {
    const summary = (people: number, groups: number) =>
      t("calc.paceGroups.summary", { people: tp("calc.paceGroups.summaryPeople", people), groups: tp("calc.paceGroups.summaryGroups", groups) });
    expect(summary(1, 1)).toBe("1 osoba w 1 grupie.");
    expect(summary(2, 2)).toBe("2 osoby w 2 grupach.");
    expect(summary(5, 3)).toBe("5 osób w 3 grupach.");
    expect(summary(22, 4)).toBe("22 osoby w 4 grupach.");
  });

  it("licznik tygodni w roku ISO i terminów w pliku odmienia się poprawnie", () => {
    expect(tp("calc.yearCalendar.weeksInfo", 52, { year: 2027 })).toBe("Rok 2027 ma 52 tygodnie.");
    expect(tp("calc.yearCalendar.weeksInfo", 53, { year: 2026 })).toBe("Rok 2026 ma 53 tygodnie.");
    expect(tp("calc.couchChallenge.slots.done", 1)).toContain("1 cotygodniowy termin");
    expect(tp("calc.couchChallenge.slots.done", 4)).toContain("4 cotygodniowe terminy");
    expect(tp("calc.couchChallenge.slots.done", 5)).toContain("5 cotygodniowych terminów");
  });
});
