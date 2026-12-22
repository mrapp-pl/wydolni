import { describe, expect, it, vi } from "vitest";
import type { FitnessUpdateSuggestion } from "@wydolni/core/fitness-update";
import { applyFitnessSuggestion } from "./fitness-update";
import type { ZonesRow } from "./profile";

const row = (extra: Partial<ZonesRow> = {}) =>
  ({ id: "z1", valid_from: "2026-01-01", hr_max: 190, hr_rest: 50, lthr: null, lt1_hr: null, lt2_hr: null, lt1_pace_s_per_km: null, lt2_pace_s_per_km: null, pace_zones: { basis: { kind: "10k", timeSeconds: 3000 }, t10k: 300 }, ...extra }) as unknown as ZonesRow;
const suggestion = { direction: "faster", currentT10kSPerKm: 300, suggestedT10kSPerKm: 290, changeFraction: -0.033, basis: { effort: {} as never, date: "2026-11-12" }, reason: "" } as FitnessUpdateSuggestion;

describe("applyFitnessSuggestion", () => {
  it("saves a new version from today with the new T10K, the given note and unchanged heart-rate fields", async () => {
    const addVersion = vi.fn(async (_input: unknown) => row());
    await applyFitnessSuggestion({ addVersion }, row(), suggestion, "2026-12-06", "Z aktywności z 2026-11-12");
    expect(addVersion.mock.calls[0]![0]).toMatchObject({
      validFrom: "2026-12-06",
      source: "field_test",
      hrMax: 190,
      hrRest: 50,
      note: "Z aktywności z 2026-11-12",
      paceZones: { basis: { kind: "10k", timeSeconds: 2900 } },
    });
  });
  it("keeps the lab_test source when LT1 and LT2 exist", async () => {
    const addVersion = vi.fn(async (_input: unknown) => row());
    await applyFitnessSuggestion({ addVersion }, row({ lt1_hr: 150, lt2_hr: 170 }), suggestion, "2026-12-06", "n");
    expect(addVersion.mock.calls[0]![0]).toMatchObject({ source: "lab_test", lt1Hr: 150 });
  });
  it("keeps the zone limits copied from a lab report", async () => {
    const addVersion = vi.fn(async (_input: unknown) => row());
    const report = [110, 130, 150, 165, 178, 190];
    await applyFitnessSuggestion({ addVersion }, row({ hr_zones: { source: "lab", zones: [], report } }), suggestion, "2026-12-06", "n");
    expect(addVersion.mock.calls[0]![0]).toMatchObject({ source: "lab_test", hrZones: { report } });
  });
});
