import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WellnessCard } from "./WellnessCard";
import type { DayData, DayModel, Repos } from "./model";

// #2238: the steps field shows the average of the 7 days before the viewed day (same core view as the Today card).
const day = (d: string, steps: number | null) => ({ day: d, steps, weight_kg: null, sleep_minutes: null, resting_hr: null, hrv_ms: null, readiness: null });
const render = (wellness: unknown[]) =>
  renderToStaticMarkup(
    <WellnessCard data={{ day: "2026-12-16", wellness } as unknown as DayData} model={{ recovery: null, trend: { points: [] }, baseline: {} } as unknown as DayModel} repos={{} as Repos} onSaved={() => {}} />,
  );

describe("WellnessCard steps average", () => {
  it("averages the logged days of the previous week, today excluded", () => {
    const html = render([day("2026-12-09", 1000), day("2026-12-10", 8000), day("2026-12-12", 9000), day("2026-12-15", 10000), day("2026-12-16", 50000)]);
    // 9–15 Dec: (1000 + 8000 + 9000 + 10000) / 4
    expect(html).toMatch(/Kroki: średnio 7\s?000 dziennie w 7 poprzednich dniach/);
  });

  it("no hint without steps in the previous 7 days", () => {
    expect(render([day("2026-12-16", 5000)])).not.toContain("w 7 poprzednich dniach");
  });
});
