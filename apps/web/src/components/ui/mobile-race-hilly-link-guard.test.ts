import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// #2230 on the phone: the race page's course-vs-training line links to the journal with the hilly filter, and the
// journal reads that route param. SwitchRow exposes its state on the web build too (aria-checked).
const read = (p: string) => readFileSync(new URL(`../../../../mobile/src/${p}`, import.meta.url), "utf8");

describe("phone race page → hilly runs", () => {
  it("shows the link only with the comparison line and opens the journal tab with teren=pagorkowate", () => {
    const hub = read("components/race/RaceHubScreen.tsx");
    expect(hub).toMatch(/\{vsTraining \? \(\s*<TextLink\s+label=\{t\("races\.course\.hillyRuns"\)\}/);
    expect(hub).toContain('router.push({ pathname: "/(tabs)/dziennik", params: { [HILLY_URL_PARAM]: HILLY_URL_VALUE } })');
  });

  it("the journal turns the filter on from the route param", () => {
    const journal = read("components/journal/JournalScreen.tsx");
    expect(journal).toContain("hillyFromSearch(linkParams[HILLY_URL_PARAM])");
  });

  it("SwitchRow has aria-checked for RN-web", () => {
    expect(read("components/ui/SwitchRow.tsx")).toContain("aria-checked={value}");
  });
});
