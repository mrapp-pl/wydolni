import { describe, expect, it } from "vitest";
import { DEVICE_SOURCES, hasPhoneSteps, IMPORT_DEVICES, phoneSources, PHONE_STEPS } from "./import-picker";

describe("import picker table (#2190)", () => {
  it("gives every device at least one import, without duplicates", () => {
    for (const d of IMPORT_DEVICES) {
      expect(DEVICE_SOURCES[d].length, d).toBeGreaterThan(0);
      expect(new Set(DEVICE_SOURCES[d]).size, d).toBe(DEVICE_SOURCES[d].length);
    }
  });

  it("sends each device to the import that reads its files", () => {
    expect(DEVICE_SOURCES.garmin).toEqual(["activityFiles", "garminExport"]);
    expect(DEVICE_SOURCES.strava).toEqual(["activityFiles"]);
    expect(DEVICE_SOURCES.apple).toEqual(["appleExport"]);
    expect(DEVICE_SOURCES.samsung).toEqual(["bodyCsv"]);
    expect(DEVICE_SOURCES.otherWatch).toEqual(["activityFiles", "bodyCsv"]);
  });

  it("on the phone drops web-only imports, and a device left without one has its own steps", () => {
    expect(phoneSources("apple")).toEqual([]);
    expect(phoneSources("garmin")).toEqual(["activityFiles", "garminExport"]);
    for (const d of IMPORT_DEVICES) if (phoneSources(d).length === 0) expect(hasPhoneSteps(d), d).toBe(true);
    expect(PHONE_STEPS.every((d) => IMPORT_DEVICES.includes(d))).toBe(true);
    expect(hasPhoneSteps("scale")).toBe(false);
  });
});
