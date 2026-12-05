import { deflateRawSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  ZipError,
  crc32,
  extractZipEntry,
  isDuplicateActivity,
  listZipEntries,
  planZipImport,
  summarizeBatch,
  type InflateRaw,
} from "./activity-zip";

const inflate: InflateRaw = (d) => new Uint8Array(inflateRawSync(d));

interface Spec {
  name: string;
  data: Uint8Array;
  method?: 0 | 8;
  flags?: number;
}

/** Hand-built ZIP (synthetic) so the parser is tested without any archive library. */
function buildZip(specs: Spec[]): Uint8Array {
  const parts: number[] = [];
  const central: number[] = [];
  const w16 = (a: number[], v: number) => a.push(v & 0xff, (v >> 8) & 0xff);
  const w32 = (a: number[], v: number) => a.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);
  for (const s of specs) {
    const method = s.method ?? 8;
    const stored = method === 0 ? s.data : new Uint8Array(deflateRawSync(s.data));
    const name = Array.from(new TextEncoder().encode(s.name));
    const offset = parts.length;
    const crc = crc32(s.data);
    w32(parts, 0x04034b50); w16(parts, 20); w16(parts, s.flags ?? 0); w16(parts, method); w16(parts, 0); w16(parts, 0);
    w32(parts, crc); w32(parts, stored.length); w32(parts, s.data.length); w16(parts, name.length); w16(parts, 0);
    parts.push(...name, ...stored);
    w32(central, 0x02014b50); w16(central, 20); w16(central, 20); w16(central, s.flags ?? 0); w16(central, method); w16(central, 0); w16(central, 0);
    w32(central, crc); w32(central, stored.length); w32(central, s.data.length); w16(central, name.length); w16(central, 0); w16(central, 0);
    w16(central, 0); w16(central, 0); w32(central, 0); w32(central, offset);
    central.push(...name);
  }
  const cdOffset = parts.length;
  const all = [...parts, ...central];
  w32(all, 0x06054b50); w16(all, 0); w16(all, 0); w16(all, specs.length); w16(all, specs.length);
  w32(all, central.length); w32(all, cdOffset); w16(all, 0);
  return Uint8Array.from(all);
}

const text = (s: string) => new TextEncoder().encode(s);

describe("listZipEntries / extractZipEntry", () => {
  it("lists and extracts stored and deflated entries", async () => {
    const zip = buildZip([
      { name: "a.gpx", data: text("<gpx>".repeat(50)) },
      { name: "dir/", data: new Uint8Array(0), method: 0 },
      { name: "b.tcx", data: text("hello"), method: 0 },
    ]);
    const entries = listZipEntries(zip);
    expect(entries.map((e) => e.name)).toEqual(["a.gpx", "dir/", "b.tcx"]);
    expect(entries[1]!.isDirectory).toBe(true);
    expect(new TextDecoder().decode(await extractZipEntry(zip, entries[0]!, inflate))).toBe("<gpx>".repeat(50));
    expect(new TextDecoder().decode(await extractZipEntry(zip, entries[2]!, inflate))).toBe("hello");
  });

  it("rejects non-zip, truncated and corrupt input", async () => {
    expect(() => listZipEntries(text("plain text, not a zip file at all"))).toThrow(expect.objectContaining({ code: "NOT_ZIP" }));
    const zip = buildZip([{ name: "a.gpx", data: text("x".repeat(100)) }]);
    expect(() => listZipEntries(zip.subarray(0, zip.length - 10))).toThrow(ZipError);
    const bad = zip.slice();
    bad[30 + "a.gpx".length] = ~bad[30 + "a.gpx".length]!; // inside the compressed data
    const entry = listZipEntries(bad)[0]!;
    await expect(extractZipEntry(bad, entry, inflate)).rejects.toMatchObject({ code: "CORRUPT" });
  });

  it("refuses encrypted entries, unknown methods, oversized and bomb-like entries", async () => {
    const zip = buildZip([{ name: "a.gpx", data: text("abc"), method: 0 }]);
    const base = listZipEntries(zip)[0]!;
    await expect(extractZipEntry(zip, { ...base, encrypted: true }, inflate)).rejects.toMatchObject({ code: "ENCRYPTED" });
    await expect(extractZipEntry(zip, { ...base, method: 12 }, inflate)).rejects.toMatchObject({ code: "METHOD" });
    await expect(extractZipEntry(zip, { ...base, size: 31 * 1024 * 1024 }, inflate)).rejects.toMatchObject({ code: "TOO_BIG" });
    await expect(extractZipEntry(zip, { ...base, size: 100_000, compressedSize: 10 }, inflate)).rejects.toMatchObject({ code: "BOMB" });
  });

  it("does not call inflate for a lying size and detects a size mismatch", async () => {
    const zip = buildZip([{ name: "a.gpx", data: text("a".repeat(500)) }]);
    const entry = listZipEntries(zip)[0]!;
    await expect(extractZipEntry(zip, { ...entry, size: 400 }, () => text("a".repeat(500)))).rejects.toMatchObject({ code: "CORRUPT" });
  });

  it("reads UTF-8 names", () => {
    const zip = buildZip([{ name: "bieg_łąka.gpx", data: text("x"), flags: 0x800 }]);
    expect(listZipEntries(zip)[0]!.name).toBe("bieg_łąka.gpx");
  });
});

describe("planZipImport", () => {
  it("keeps activity files and nested zips, skips junk and unsafe paths", () => {
    const mk = (name: string) => ({ name, method: 0, compressedSize: 1, size: 1, crc32: 0, localHeaderOffset: 0, isDirectory: name.endsWith("/"), encrypted: false });
    const plan = planZipImport(
      ["DI_CONNECT/", "DI_CONNECT/up/1.zip", "run.FIT", "a/b.gpx", "__MACOSX/a/b.gpx", ".hidden.fit", "../evil.fit", "/abs.tcx", "notes.txt", "x\\y.tcx"].map(mk),
    );
    expect(plan.files.map((f) => [f.entry.name, f.kind])).toEqual([
      ["DI_CONNECT/up/1.zip", "zip"],
      ["run.FIT", "fit"],
      ["a/b.gpx", "gpx"],
      ["x\\y.tcx", "tcx"],
    ]);
    expect(plan.skipped).toBe(6);
  });
});

describe("duplicates and batch summary", () => {
  const run = { startedAt: "2026-12-01T07:00:00Z", distanceM: 10_000 };

  it("matches the same start and distance within tolerance only", () => {
    expect(isDuplicateActivity(run, { startedAt: "2026-12-01T07:00:45Z", distanceM: 10_090 })).toBe(true);
    expect(isDuplicateActivity(run, { startedAt: "2026-12-01T07:02:00Z", distanceM: 10_000 })).toBe(false);
    expect(isDuplicateActivity(run, { startedAt: "2026-12-01T07:00:00Z", distanceM: 11_000 })).toBe(false);
    expect(isDuplicateActivity({ ...run, distanceM: 0 }, { ...run, distanceM: 15 })).toBe(true);
    expect(isDuplicateActivity(run, { startedAt: "garbage", distanceM: 10_000 })).toBe(false);
  });

  it("summarizes: imported, duplicates (existing and within the batch), unreadable", () => {
    const s = summarizeBatch(
      [
        { name: "1.fit", result: { ok: true, activity: run } },
        { name: "1-copy.gpx", result: { ok: true, activity: { ...run, distanceM: 10_020 } } },
        { name: "2.fit", result: { ok: true, activity: { startedAt: "2026-12-02T07:00:00Z", distanceM: 5000 } } },
        { name: "3.fit", result: { ok: true, activity: { startedAt: "2026-11-30T07:00:00Z", distanceM: 8000 } } },
        { name: "bad.fit", result: { ok: false, code: "CORRUPT" } },
      ],
      [{ startedAt: "2026-11-30T07:00:10Z", distanceM: 8000 }],
    );
    expect(s.imported.map((i) => i.name)).toEqual(["1.fit", "2.fit"]);
    expect(s.duplicates).toEqual([
      { name: "1-copy.gpx", of: "1.fit" },
      { name: "3.fit", of: "existing" },
    ]);
    expect(s.unreadable).toEqual([{ name: "bad.fit", code: "CORRUPT" }]);
  });
});
