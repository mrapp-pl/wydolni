// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import type { ZonesRow } from "@wydolni/data/profile";
import { HrZonesCard } from "./HrZonesCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const withHr = syntheticSamples([
  { durationS: 600, speed: 3, hr: [130, 130] },
  { durationS: 300, speed: 4, hr: [185, 185] },
]);
const noHr = syntheticSamples([{ durationS: 600, speed: 3 }]);

const zonesRow = { hr_max: 190, lthr: 172, pace_zones: null, lt1_hr: null, lt2_hr: null, lt2_pace_s_per_km: null } as unknown as ZonesRow;

async function mount(samples: typeof withHr | undefined, row: ZonesRow | null) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<HrZonesCard samples={samples} profile={{ current: async () => row }} />));
  return host;
}

describe("HrZonesCard (#1550)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders nothing without heart-rate samples", async () => {
    expect((await mount(noHr, zonesRow)).textContent).toBe("");
    expect((await mount(undefined, zonesRow)).textContent).toBe("");
  });

  it("shows a hint with a link to the profile when there are no zones", async () => {
    const host = await mount(withHr, null);
    expect(host.textContent).toContain("Ustaw strefy tętna");
    expect(host.querySelector("a")?.getAttribute("href")).toBe("/app/profil");
  });

  it("lists four bands with time and percentage as text", async () => {
    const host = await mount(withHr, zonesRow);
    const rows = [...host.querySelectorAll("tbody tr")].map((r) => r.textContent ?? "");
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain("Spokojnie");
    expect(rows[0]).toContain("do 154");
    expect(rows[0]).toMatch(/\d+%/);
    expect(rows[3]).toContain("Mocno");
    expect(rows[3]).toContain("od 177");
  });

  it("uses the limits copied from a lab report and says which report zones make each band", async () => {
    const row = { ...zonesRow, hr_zones: { source: "lab", zones: [], report: [110, 125, 140, 160, 175, 190] } } as unknown as ZonesRow;
    const host = await mount(withHr, row);
    const rows = [...host.querySelectorAll("tbody tr")].map((r) => r.textContent ?? "");
    expect(rows[0]).toContain("do 140");
    expect(rows[1]).toContain("141–160");
    expect(rows[2]).toContain("161–175");
    expect(rows[3]).toContain("od 176");
    expect(host.textContent).toContain("spokojnie to strefy 1 i 2");
  });
});
