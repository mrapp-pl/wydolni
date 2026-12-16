import { describe, expect, it } from "vitest";
import { DEVICE_SOURCES, IMPORT_DEVICES, isImportDevice } from "./import-picker";

describe("import picker table (#2190)", () => {
  it("gives every device at least one import, without duplicates", () => {
    for (const d of IMPORT_DEVICES) {
      expect(DEVICE_SOURCES[d].length, d).toBeGreaterThan(0);
      expect(new Set(DEVICE_SOURCES[d]).size, d).toBe(DEVICE_SOURCES[d].length);
    }
  });

  it("sends watches without their own importer to activity files and body CSV", () => {
    expect(DEVICE_SOURCES.otherWatch).toEqual(["activityFiles", "bodyCsv"]);
    expect(DEVICE_SOURCES.garmin[0]).toBe("garminExport");
  });

  it("recognises saved device values and rejects anything else", () => {
    expect(isImportDevice("scale")).toBe(true);
    expect(isImportDevice("fitbit")).toBe(false);
    expect(isImportDevice(null)).toBe(false);
  });
});
