import { describe, expect, it } from "vitest";
import { pl } from "./pl";

// The activity list has one name everywhere: "Aktywności" (nav, offline hint, More menu description).
describe("activity list name", () => {
  it("is the same in the nav, offline hints and the More menu", () => {
    expect(pl.nav.journal).toBe("Aktywności");
    expect(pl.pwa.offlineHints.journal).toBe(pl.nav.journal);
    expect(pl.nav.desc.journal.startsWith(pl.nav.journal)).toBe(true);
  });

  it("does not call the activity list 'Dziennik treningów' in screen names", () => {
    const names = [pl.nav.journal, pl.pwa.offlineHints.journal, pl.nav.desc.journal, pl.site.returning.journal];
    for (const name of names) expect(name).not.toMatch(/dziennik/i);
  });
});
