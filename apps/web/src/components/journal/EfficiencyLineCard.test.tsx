// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import type { ActivityRow } from "@wydolni/data/activities";
import { EfficiencyLineCard } from "./EfficiencyLineCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const row = (id: string, date: string, hr: number | null, source = "manual") =>
  ({ id, local_date: date, sport: "run", source, distance_m: 10000, duration_s: 3600, avg_hr: hr }) as unknown as ActivityRow;
const peers = [row("a", "2026-11-01", 150), row("b", "2026-11-08", 150), row("c", "2026-11-15", 150)];

async function mount(current: ActivityRow, rows: ActivityRow[]) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<EfficiencyLineCard repo={{ list: async () => rows }} activity={current} />));
  return host;
}

describe("EfficiencyLineCard (#1616)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("shows a higher-than-recent line", async () => {
    const cur = row("n", "2026-12-01", 140);
    const host = await mount(cur, [cur, ...peers]);
    expect(host.textContent).toContain("Wyższa niż w Twoich ostatnich biegach");
  });
  it("is hidden without heart rate, for Strava rows and with too few peers", async () => {
    const noHr = row("n", "2026-12-01", null);
    expect((await mount(noHr, peers)).textContent).toBe("");
    const strava = row("n", "2026-12-01", 140, "strava");
    expect((await mount(strava, peers)).textContent).toBe("");
    const cur = row("n", "2026-12-01", 140);
    expect((await mount(cur, peers.slice(0, 2))).textContent).toBe("");
  });
});
