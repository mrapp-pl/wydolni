// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import type { ActivityRow } from "@wydolni/data/activities";
import type { ZonesRow } from "@wydolni/data/profile";
import { WeekEffortCard } from "./WeekEffortCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const zonesRow = { hr_max: 190, lthr: 172, pace_zones: null, lt1_hr: null, lt2_hr: null, lt2_pace_s_per_km: null } as unknown as ZonesRow;
const easy = syntheticSamples([{ durationS: 900, speed: 3, hr: [130, 130] }]);
const noHr = syntheticSamples([{ durationS: 900, speed: 3 }]);
const row = (id: string, date: string, source = "manual") => ({ id, local_date: date, sport: "run", source }) as unknown as ActivityRow;

// 2026-12-07 is a Monday; the week starts the same day.
const today = "2026-12-09";

async function mount(rows: ActivityRow[], streams: Record<string, typeof easy>) {
  const host = document.createElement("div");
  document.body.append(host);
  const repo = { getStreams: async (ids: readonly string[]) => new Map(ids.flatMap((id) => (streams[id] ? [[id, { samples: streams[id] } as never] as const] : []))) };
  await act(async () =>
    createRoot(host).render(<WeekEffortCard repo={repo} profile={{ current: async () => zonesRow }} rows={rows} today={today} />),
  );
  return host;
}

describe("WeekEffortCard (#1619)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("describes a mostly easy week from two runs with heart rate", async () => {
    const host = await mount([row("a", "2026-12-07"), row("b", "2026-12-08")], { a: easy, b: easy });
    expect(host.textContent).toContain("spokojny wysiłek");
  });

  it("is hidden with fewer than two runs with heart rate, and ignores Strava rows", async () => {
    expect((await mount([row("a", "2026-12-07"), row("b", "2026-12-08")], { a: easy, b: noHr })).textContent).toBe("");
    expect((await mount([row("a", "2026-12-07"), row("b", "2026-12-08", "strava")], { a: easy, b: easy })).textContent).toBe("");
  });
});
