import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { writeZip } from "@wydolni/core/zip-store";
import { previewGarminTexts } from "@wydolni/core/health-import-preview";
import { pickedFromBytes } from "../journal/batch-import";
import { garminTextsFromZip } from "./garmin-archive";

describe("garminTextsFromZip", () => {
  it("takes only the health files out of the whole archive, whatever folder they are in", async () => {
    const weight = [{ metaData: { calendarDate: "2026-11-01T06:00:00.0", sequence: 1 }, weight: { weight: 70500, timestampGMT: "2026-11-01T06:00:00.0" } }];
    const text = (s: string) => new TextEncoder().encode(s);
    const zip = writeZip([
      { name: "DI_CONNECT/DI-Connect-Wellness/1_userBioMetrics.json", bytes: text(JSON.stringify(weight)) },
      { name: "DI_CONNECT/DI-Connect-User/user_profile.json", bytes: text("{}") },
      { name: "DI_CONNECT/DI-Connect-Uploaded-Files/part1.zip", bytes: text("not read") },
    ], { modified: new Date(0) });
    const { texts, unreadable } = await garminTextsFromZip(pickedFromBytes("garmin.zip", zip), (data) => new Uint8Array(inflateRawSync(data)));
    expect(texts.map((t) => t.name)).toEqual(["DI_CONNECT/DI-Connect-Wellness/1_userBioMetrics.json"]);
    expect(unreadable).toEqual([]);
    expect(previewGarminTexts(texts, []).preview).toMatchObject({ days: 1, fieldCounts: { weight_kg: 1 } });
  });

  it("a damaged file is named and the others are still read", async () => {
    const bytes = new TextEncoder().encode("[]");
    const zip = writeZip([
      { name: "a_sleepData.json", bytes },
      { name: "b_sleepData.json", bytes },
    ], { modified: new Date(0) });
    zip[zip.findIndex((_, i) => zip[i] === 0x5b && zip[i + 1] === 0x5d)] = 0x20; // the first file no longer matches its checksum
    const out = await garminTextsFromZip(pickedFromBytes("garmin.zip", zip));
    expect(out.unreadable).toEqual(["a_sleepData.json"]);
    expect(out.texts).toEqual([{ name: "b_sleepData.json", text: "[]" }]);
  });

  it("rejects a file that is not an archive", async () => {
    await expect(garminTextsFromZip(pickedFromBytes("x.zip", new Uint8Array(40)))).rejects.toThrow();
  });
});
