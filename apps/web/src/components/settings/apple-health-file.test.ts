import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { crc32 } from "@wydolni/core/activity-zip";
import { AppleFileError, parseAppleHealthFile } from "./apple-health-file";

const XML =
  '<HealthData>\n<Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Watch" unit="count/min" startDate="2026-12-01 07:00:00 +0100" endDate="2026-12-01 07:00:00 +0100" value="52"/>\n</HealthData>';

/** Minimal single-entry ZIP (method 0 = stored, 8 = deflate). */
function zip(name: string, content: string, method: 0 | 8): Uint8Array {
  const data = new TextEncoder().encode(content);
  const stored = method === 8 ? new Uint8Array(deflateRawSync(data)) : data;
  const nameBytes = new TextEncoder().encode(name);
  const local = new Uint8Array(30 + nameBytes.length);
  const lv = new DataView(local.buffer);
  const fields = (v: DataView, o: number) => {
    v.setUint16(o + 6, 0x0800, true); // flags: UTF-8 names (relative to the signature)
    v.setUint16(o + 8, method, true);
    v.setUint32(o + 14, crc32(data), true);
    v.setUint32(o + 18, stored.length, true);
    v.setUint32(o + 22, data.length, true);
    v.setUint16(o + 26, nameBytes.length, true);
  };
  lv.setUint32(0, 0x04034b50, true);
  fields(lv, 0);
  local.set(nameBytes, 30);
  const central = new Uint8Array(46 + nameBytes.length);
  const cv = new DataView(central.buffer);
  cv.setUint32(0, 0x02014b50, true);
  fields(cv, 0);
  cv.setUint16(10, method, true);
  cv.setUint32(16, crc32(data), true);
  cv.setUint32(20, stored.length, true);
  cv.setUint32(24, data.length, true);
  cv.setUint16(28, nameBytes.length, true);
  cv.setUint32(42, 0, true);
  central.set(nameBytes, 46);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, 1, true);
  ev.setUint16(10, 1, true);
  ev.setUint32(12, central.length, true);
  ev.setUint32(16, local.length + stored.length, true);
  return Buffer.concat([local, stored, central, end]);
}

const file = (parts: BlobPart[], name: string) => new File(parts, name);

describe("parseAppleHealthFile", () => {
  it("parses a plain export.xml", async () => {
    const res = await parseAppleHealthFile(file([XML], "export.xml"));
    expect(res.records).toHaveLength(1);
    expect(res.error).toBeUndefined();
  });

  it.each([0, 8] as const)("parses export.xml inside a ZIP (method %i)", async (method) => {
    const bytes = zip("apple_health_export/export.xml", XML, method);
    const res = await parseAppleHealthFile(file([bytes as BlobPart], "export.zip"));
    expect(res.records).toHaveLength(1);
  });

  it("reports a ZIP without export.xml and non-export files", async () => {
    await expect(parseAppleHealthFile(file([zip("notes.txt", "hi", 0) as BlobPart], "x.zip"))).rejects.toMatchObject({ code: "NO_EXPORT_XML" });
    await expect(parseAppleHealthFile(file(["just text"], "notes.txt"))).rejects.toBeInstanceOf(AppleFileError);
  });
});
