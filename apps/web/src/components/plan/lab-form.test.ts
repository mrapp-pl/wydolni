import { describe, expect, it } from "vitest";
import type { ZonesRow } from "@wydolni/data/profile";
import { checkLabForm, type LabForm, labFormFromZones, labFormToZonesInput, reportFieldError } from "./lab-form";

const row = {
  valid_from: "2026-10-01", hr_max: 192, hr_rest: 48, lthr: null, lt1_hr: 148, lt2_hr: 172, lt1_pace_s_per_km: 330, lt2_pace_s_per_km: 270,
  pace_zones: { basis: { kind: "10k", timeSeconds: 2640 }, t10k: 264 },
  hr_zones: { source: "lab", zones: [], report: [112, 132, 148, 160, 172, 192] },
} as unknown as ZonesRow;
const empty: LabForm = { hrmax: "", lthr: "", lt1: "", lt2: "", lt2Pace: "", report: ["", "", "", "", "", ""], validFrom: "2026-11-30" };

describe("lab form → zones version", () => {
  it("stored version fills the fields and saves back without losing anything", () => {
    const form = labFormFromZones(row, "2026-11-30");
    expect(form).toEqual({ hrmax: "192", lthr: "", lt1: "148", lt2: "172", lt2Pace: "4:30", report: ["112", "132", "148", "160", "172", "192"], validFrom: "2026-11-30" });
    expect(labFormToZonesInput(form, row)).toMatchObject({
      validFrom: "2026-11-30", source: "lab_test", hrMax: 192, hrRest: 48, lthr: null, lt1Hr: 148, lt2Hr: 172, lt1PaceSecPerKm: 330, lt2PaceSecPerKm: 270,
      paceZones: { basis: { kind: "10k", timeSeconds: 2640 }, t10k: 264 },
      hrZones: { source: "lab", report: [112, 132, 148, 160, 172, 192] },
    });
  });

  it("no version yet: an empty form, and only heart rate is enough to save", () => {
    expect(labFormFromZones(null, "2026-11-30")).toEqual(empty);
    expect(labFormToZonesInput({ ...empty, hrmax: "190" }, null)).toMatchObject({ source: "manual", hrMax: 190, paceZones: { basis: null, t10k: null }, hrZones: { source: "hrmax" } });
  });

  it("clearing the six limits goes back to calculated zones", () => {
    const saved = labFormToZonesInput({ ...labFormFromZones(row, "2026-11-30"), report: empty.report }, row)!;
    expect(saved.hrZones).not.toHaveProperty("report");
  });

  it("invalid fields block the save", () => {
    const cases: [Partial<LabForm>, object][] = [
      [{ hrmax: "300" }, { hrmax: "hr" }],
      [{ lthr: "abc" }, { lthr: "hr" }],
      [{ lt1: "170", lt2: "160" }, { lt2: "labOrder" }],
      [{ lt2Pace: "4.30" }, { lt2Pace: "pace" }],
      [{ validFrom: "" }, { validFrom: "date" }],
    ];
    for (const [patch, errors] of cases) {
      expect(checkLabForm({ ...empty, ...patch }).errors).toEqual(errors);
      expect(labFormToZonesInput({ ...empty, ...patch }, null)).toBeNull();
    }
  });

  it("report fields: quiet while typing, complete after a save attempt", () => {
    const form = { ...empty, report: ["110", "13", "", "", "", ""] };
    const check = checkLabForm(form);
    expect(form.report.map((_, i) => reportFieldError(form, check, i, false))).toEqual([null, null, null, null, null, null]);
    expect(form.report.map((_, i) => reportFieldError(form, check, i, true))).toEqual([null, "range", "missing", "missing", "missing", "missing"]);
  });
});
