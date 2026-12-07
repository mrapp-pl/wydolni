import { describe, expect, it } from "vitest";
import { pl } from "./pl";

// Destination names (ux-kierunek §4, decision 86): "Jedzenie" is the food log, "Dziennik" is the activity list.
describe("destination names", () => {
  it("calls the activity list Dziennik in the nav, offline hints and screen title", () => {
    expect(pl.nav.journal).toBe("Dziennik");
    expect(pl.pwa.offlineHints.journal).toBe(pl.nav.journal);
    expect(pl.panel.journal.title).toBe(pl.nav.journal);
  });

  it("calls the food log Jedzenie and keeps Dziennik for activities only", () => {
    expect(pl.nav.nutrition).toBe("Jedzenie");
    expect(pl.panel.nutrition.title).toBe(pl.nav.nutrition);
    expect(pl.pwa.offlineHints.nutrition).toBe(pl.nav.nutrition);
    expect(pl.pwa.shortcuts.nutrition).toBe(pl.nav.nutrition);
    expect(pl.nav.desc.nutrition).not.toMatch(/dziennik/i);
    expect(pl.nav.desc.journal).not.toMatch(/dziennik/i);
  });
});
