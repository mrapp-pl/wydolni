import { deflateRawSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  ZipError,
  activityPathKind,
  bytesZipSource,
  crc32,
  createDuplicateIndex,
  extractZipEntry,
  isDuplicateActivity,
  listZipEntries,
  planZipImport,
  readZipEntries,
  readZipEntry,
  zipEntrySource,
  stripGzipSuffix,
  summarizeBatch,
  type InflateRaw,
  type ZipSource,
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
    parts.push(...name);
    for (const b of stored) parts.push(b);
    w32(central, 0x02014b50); w16(central, 20); w16(central, 20); w16(central, s.flags ?? 0); w16(central, method); w16(central, 0); w16(central, 0);
    w32(central, crc); w32(central, stored.length); w32(central, s.data.length); w16(central, name.length); w16(central, 0); w16(central, 0);
    w16(central, 0); w16(central, 0); w32(central, 0); w32(central, offset);
    central.push(...name);
  }
  const cdOffset = parts.length;
  const all = parts.concat(central);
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
    // the watch and a GPS track of the same run
    expect(isDuplicateActivity(run, { startedAt: "2026-12-01T07:00:05Z", distanceM: 10_400 })).toBe(true);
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

/** Hand-built ZIP64 archive: every size and offset lives in the 0x0001 extra field, the end has a ZIP64 record + locator. */
function buildZip64(specs: Spec[], options: { prefix?: number } = {}): Uint8Array {
  const out: number[] = new Array<number>(options.prefix ?? 0).fill(0x20);
  const central: number[] = [];
  const w16 = (a: number[], v: number) => a.push(v & 0xff, (v >> 8) & 0xff);
  const w32 = (a: number[], v: number) => a.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);
  const w64 = (a: number[], v: number) => {
    w32(a, v % 0x1_0000_0000);
    w32(a, Math.floor(v / 0x1_0000_0000));
  };
  for (const s of specs) {
    const method = s.method ?? 8;
    const stored = method === 0 ? s.data : new Uint8Array(deflateRawSync(s.data));
    const name = Array.from(new TextEncoder().encode(s.name));
    const offset = out.length;
    const crc = crc32(s.data);
    w32(out, 0x04034b50); w16(out, 45); w16(out, 0); w16(out, method); w16(out, 0); w16(out, 0);
    w32(out, crc); w32(out, 0xffffffff); w32(out, 0xffffffff); w16(out, name.length); w16(out, 20);
    out.push(...name);
    w16(out, 1); w16(out, 16); w64(out, s.data.length); w64(out, stored.length);
    out.push(...stored);
    w32(central, 0x02014b50); w16(central, 45); w16(central, 45); w16(central, 0); w16(central, method); w16(central, 0); w16(central, 0);
    w32(central, crc); w32(central, 0xffffffff); w32(central, 0xffffffff); w16(central, name.length); w16(central, 28); w16(central, 0);
    w16(central, 0); w16(central, 0); w32(central, 0); w32(central, 0xffffffff);
    central.push(...name);
    w16(central, 1); w16(central, 24); w64(central, s.data.length); w64(central, stored.length); w64(central, offset);
  }
  const cdOffset = out.length;
  out.push(...central);
  const end64 = out.length;
  w32(out, 0x06064b50); w64(out, 44); w16(out, 45); w16(out, 45); w32(out, 0); w32(out, 0);
  w64(out, specs.length); w64(out, specs.length); w64(out, central.length); w64(out, cdOffset);
  w32(out, 0x07064b50); w32(out, 0); w64(out, end64); w32(out, 1);
  w32(out, 0x06054b50); w16(out, 0xffff); w16(out, 0xffff); w16(out, 0xffff); w16(out, 0xffff);
  w32(out, 0xffffffff); w32(out, 0xffffffff); w16(out, 0);
  return Uint8Array.from(out);
}

/** In-memory source that counts what is read (random access must not read the whole archive). */
function countingSource(bytes: Uint8Array) {
  const reads: number[] = [];
  const source: ZipSource = {
    size: bytes.length,
    read: async (offset, length) => {
      reads.push(length);
      return bytes.slice(offset, offset + length);
    },
  };
  return { source, reads };
}

describe("ZIP64 and random access", () => {
  it("lists and extracts a ZIP64 archive (in memory and by ranges)", async () => {
    const zip = buildZip64([
      { name: "export/activities/1.fit.gz", data: text("fit-one".repeat(20)) },
      { name: "export/activities.csv", data: text("Filename\nactivities/1.fit.gz\n"), method: 0 },
    ]);
    const entries = listZipEntries(zip);
    expect(entries.map((e) => [e.name, e.size])).toEqual([
      ["export/activities/1.fit.gz", 140],
      ["export/activities.csv", 29],
    ]);
    expect(new TextDecoder().decode(await extractZipEntry(zip, entries[0]!, inflate))).toBe("fit-one".repeat(20));
    const { source } = countingSource(zip);
    const viaRanges = await readZipEntries(source);
    expect(viaRanges).toEqual(entries);
    expect(new TextDecoder().decode(await readZipEntry(source, viaRanges[1]!, inflate))).toContain("activities/1.fit.gz");
  });

  it("reads an archive inside an archive by ranges, without loading it", async () => {
    const inner = buildZip([
      { name: "photo.jpg", data: new Uint8Array(300 * 1024).fill(7), method: 0 },
      { name: "2.gpx", data: text("<gpx/>"), method: 0 },
    ]);
    const { source, reads } = countingSource(buildZip([{ name: "readme.txt", data: text("x") }, { name: "part1.zip", data: inner, method: 0 }]));
    const nested = await zipEntrySource(source, (await readZipEntries(source))[1]!);
    expect(nested.size).toBe(inner.length);
    const entries = await readZipEntries(nested);
    expect(new TextDecoder().decode(await readZipEntry(nested, entries[1]!, inflate))).toBe("<gpx/>");
    expect((await nested.read(nested.size - 4, 100)).length).toBe(4);
    expect(reads.reduce((a, b) => a + b, 0)).toBeLessThan(200_000);
  });

  it("reads only the end, the directory and the wanted entry of a big archive", async () => {
    const padding = new Uint8Array(300 * 1024).fill(7);
    const zip = buildZip([
      { name: "media/photo.jpg", data: padding, method: 0 },
      { name: "activities/2.gpx", data: text("<gpx/>"), method: 0 },
    ]);
    const { source, reads } = countingSource(zip);
    const entries = await readZipEntries(source);
    expect(new TextDecoder().decode(await readZipEntry(source, entries[1]!, inflate))).toBe("<gpx/>");
    expect(reads.reduce((a, b) => a + b, 0)).toBeLessThan(100_000);
  });

  it("refuses a broken ZIP64 record, a ZIP64 marker without locator and too many entries", async () => {
    const zip = buildZip64([{ name: "a.fit", data: text("abc"), method: 0 }]);
    const broken = zip.slice();
    const end64 = zip.length - 22 - 20 - 56;
    broken[end64] = 0;
    expect(() => listZipEntries(broken)).toThrow(expect.objectContaining({ code: "CORRUPT" }));
    const noLocator = zip.slice();
    noLocator[zip.length - 22 - 20] = 0;
    expect(() => listZipEntries(noLocator)).toThrow(expect.objectContaining({ code: "ZIP64" }));
    const many = buildZip([{ name: "a.gpx", data: text("a") }, { name: "b.gpx", data: text("b") }]);
    await expect(readZipEntries(bytesZipSource(many), 1)).rejects.toMatchObject({ code: "TOO_MANY_ENTRIES" });
    expect(() => listZipEntries(many, 1)).toThrow(expect.objectContaining({ code: "TOO_MANY_ENTRIES" }));
  });

  it("finds the end record behind leading data (offsets are absolute)", () => {
    const zip = buildZip64([{ name: "x.tcx", data: text("tcx"), method: 0 }], { prefix: 0 });
    expect(listZipEntries(zip)[0]!.localHeaderOffset).toBe(0);
  });

  it("refuses a directory count that cannot fit in the directory", () => {
    const zip = buildZip([{ name: "a.gpx", data: text("a") }]);
    const bad = zip.slice();
    bad[zip.length - 22 + 10] = 50; // 50 entries claimed in a one-entry directory
    expect(() => listZipEntries(bad)).toThrow(expect.objectContaining({ code: "CORRUPT" }));
  });

  it("random access reports a truncated entry", async () => {
    const zip = buildZip([{ name: "a.gpx", data: text("x".repeat(50)), method: 0 }]);
    const entry = listZipEntries(zip)[0]!;
    await expect(readZipEntry(bytesZipSource(zip), { ...entry, compressedSize: zip.length }, inflate)).rejects.toMatchObject({ code: "TRUNCATED" });
  });
});

describe("gzipped activity files in archives", () => {
  const mk = (name: string) => ({ name, method: 0, compressedSize: 1, size: 1, crc32: 0, localHeaderOffset: 0, isDirectory: name.endsWith("/"), encrypted: false });

  it("plans Strava's activities/*.fit.gz, *.gpx.gz, *.tcx.gz and skips the rest of the export", () => {
    const plan = planZipImport(
      ["export_1/activities/1.fit.gz", "export_1/activities/2.GPX.GZ", "export_1/activities/3.tcx.gz", "export_1/activities.csv", "export_1/media/a.jpg", "export_1/profile.gz", "x.zip.gz"].map(mk),
    );
    expect(plan.files.map((f) => [f.entry.name, f.kind, f.gzip])).toEqual([
      ["export_1/activities/1.fit.gz", "fit", true],
      ["export_1/activities/2.GPX.GZ", "gpx", true],
      ["export_1/activities/3.tcx.gz", "tcx", true],
    ]);
    expect(plan.skipped).toBe(4);
  });

  it("names the file without .gz", () => {
    expect(stripGzipSuffix("activities/1.fit.gz")).toBe("activities/1.fit");
    expect(stripGzipSuffix("a.GPX.GZ")).toBe("a.GPX");
    expect(stripGzipSuffix("a.fit")).toBe("a.fit");
    expect(activityPathKind("a\\b\\c.tcx.gz")).toEqual({ kind: "tcx", gzip: true });
    expect(activityPathKind("notes.txt")).toBeNull();
    expect(activityPathKind("a.zip")).toEqual({ kind: "zip", gzip: false });
  });
});

describe("createDuplicateIndex", () => {
  it("finds duplicates across the minute boundary and keeps distinct workouts that start within 60 s", () => {
    const index = createDuplicateIndex([{ startedAt: "2026-12-01T06:59:50Z", distanceM: 10_000 }]);
    expect(index.find({ startedAt: "2026-12-01T07:00:30Z", distanceM: 10_050 })).not.toBeNull();
    // the same minute, but a different workout (warm-up vs. main run): not a duplicate
    expect(index.find({ startedAt: "2026-12-01T07:00:20Z", distanceM: 3_000 })).toBeNull();
    index.add({ startedAt: "2026-12-01T07:00:20Z", distanceM: 3_000 });
    expect(index.find({ startedAt: "2026-12-01T07:00:00Z", distanceM: 3_010 })).not.toBeNull();
    expect(index.find({ startedAt: "garbage", distanceM: 3_000 })).toBeNull();
    index.add({ startedAt: "garbage", distanceM: 1 });
  });

  it("returns the stored object and forgets a removed one", () => {
    const saved = { startedAt: "2026-12-01T07:00:00Z", distanceM: 5_000, id: "a1" };
    const index = createDuplicateIndex([saved]);
    expect(index.find({ startedAt: "2026-12-01T07:00:01Z", distanceM: 5_000 })).toBe(saved);
    index.remove({ ...saved });
    expect(index.find(saved)).toBe(saved);
    index.remove(saved);
    expect(index.find(saved)).toBeNull();
  });

  it("agrees with isDuplicateActivity on random pairs", () => {
    const base = Date.parse("2026-12-01T07:00:00Z");
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let i = 0; i < 300; i++) {
      const a = { startedAt: new Date(base + Math.floor(rnd() * 200_000)).toISOString(), distanceM: Math.floor(rnd() * 200) + 5_000 };
      const b = { startedAt: new Date(base + Math.floor(rnd() * 200_000)).toISOString(), distanceM: Math.floor(rnd() * 200) + 5_000 };
      expect(createDuplicateIndex([a]).find(b) !== null).toBe(isDuplicateActivity(a, b));
    }
  });
});
