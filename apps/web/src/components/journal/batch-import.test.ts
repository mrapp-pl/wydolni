import { deflateRawSync, gunzipSync, gzipSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { ActivityImport, ParsedActivity } from "@wydolni/core/activity-model";
import { ActivityParseError } from "@wydolni/core/activity-model";
import { ZipError, crc32 } from "@wydolni/core/activity-zip";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import { RateLimitedError, pickedFromBytes, runBatchImport, unwrapGzip, zipErrorCode, type BatchDeps, type BatchProgress, type ImportInput, type PickedFile } from "./batch-import";

const inflate = (data: Uint8Array) => new Uint8Array(inflateRawSync(data));
const gunzip = (data: Uint8Array) => new Uint8Array(gunzipSync(data));

function zip(entries: { name: string; data: Uint8Array; deflate?: boolean }[]): Uint8Array {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name);
    const body = e.deflate ? deflateRawSync(e.data) : Buffer.from(e.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(e.deflate ? 8 : 0, 8);
    local.writeUInt32LE(crc32(e.data), 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(e.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    parts.push(local, name, body);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(e.deflate ? 8 : 0, 10);
    cd.writeUInt32LE(crc32(e.data), 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(e.data.length, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, name);
    offset += 30 + name.length + body.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, cdBuf, end]));
}

const text = (s: string) => new TextEncoder().encode(s);
const gz = (s: string) => new Uint8Array(gzipSync(text(s)));

/** Synthetic "activity file": `start|distance[|sport]`; the stub parser reads it (real parsers are tested in core). */
const act = (start: string, distanceM: number, sport = "run") => text(`${start}|${distanceM}|${sport}`);

function parsedFrom(input: ImportInput): ParsedActivity {
  const [startedAt, distance, sport] = new TextDecoder().decode(input.bytes).split("|");
  if (!startedAt || !Number.isFinite(Date.parse(startedAt))) throw new ActivityParseError("CORRUPT");
  return { format: input.name.endsWith(".fit") ? "fit" : "gpx", sport: (sport ?? "run") as ParsedActivity["sport"], title: null, startedAt, samples: [], laps: [], device: { distanceM: Number(distance) } };
}

function fakeRepo(existing: Partial<ActivityRow>[] = []) {
  const saved: ActivityImport[] = [];
  const repo: BatchDeps["repo"] = {
    list: async () => existing as ActivityRow[],
    addImported: (async (data: ActivityImport) => {
      saved.push(data);
      return { activity: { id: `id${saved.length}` }, stream: {} };
    }) as unknown as ActivitiesRepo["addImported"],
  };
  return { repo, saved };
}

function deps(repo: BatchDeps["repo"], extra: Partial<BatchDeps> = {}) {
  const parsedNames: string[] = [];
  const progress: BatchProgress[] = [];
  const d: BatchDeps = {
    repo,
    parse: async (input) => {
      parsedNames.push(input.name);
      return parsedFrom(input);
    },
    inflate,
    gunzip,
    sleep: async () => {},
    onProgress: (p) => progress.push(p),
    ...extra,
  };
  return { d, parsedNames, progress };
}

describe("runBatchImport", () => {
  it("imports plain files and a Garmin ZIP with a nested ZIP, skipping other files", async () => {
    const inner = zip([{ name: "b.fit", data: act("2026-12-02T07:00:00Z", 5000), deflate: true }]);
    const outer = zip([
      { name: "DI_CONNECT/a.gpx", data: act("2026-12-01T07:00:00Z", 10_000), deflate: true },
      { name: "readme.txt", data: text("hi") },
      { name: "nested/inner.zip", data: inner },
    ]);
    const { repo, saved } = fakeRepo();
    const { d, parsedNames, progress } = deps(repo);
    const out = await runBatchImport([pickedFromBytes("run.tcx", act("2026-12-03T07:00:00Z", 3000)), pickedFromBytes("export.zip", outer)], d);
    expect(out.unreadable).toEqual([]);
    expect(out.added).toHaveLength(3);
    expect(parsedNames).toEqual(["run.tcx", "export.zip/DI_CONNECT/a.gpx", "export.zip/nested/inner.zip/b.fit"]);
    expect(saved.map((s) => s.startedAt)).toEqual(["2026-12-03T07:00:00Z", "2026-12-01T07:00:00Z", "2026-12-02T07:00:00Z"]);
    expect(progress.at(-1)).toEqual({ done: 4, total: 4, waitS: null });
  });

  it("reads a Strava archive: gzipped files, titles and types from activities.csv, browser-parsed files first", async () => {
    const csv = [
      "Activity ID,Activity Date,Activity Name,Activity Type,Filename",
      '1,"Dec 1, 2026, 7:00:00 AM","Bieg, spokojnie",Run,activities/1.fit.gz',
      '2,"Dec 2, 2026, 7:00:00 AM",Do pracy,Ride,activities/2.gpx.gz',
    ].join("\n");
    const archive = zip([
      { name: "export_9/activities.csv", data: text(csv), deflate: true },
      { name: "export_9/activities/1.fit.gz", data: gz("2026-12-01T07:00:00Z|8000|run") },
      { name: "export_9/activities/2.gpx.gz", data: gz("2026-12-02T07:00:00Z|12000|run") },
      { name: "export_9/media/photo.jpg", data: text("jpeg") },
      { name: "export_9/profile.csv", data: text("x") },
    ]);
    const { repo, saved } = fakeRepo();
    const { d, parsedNames } = deps(repo);
    const out = await runBatchImport([pickedFromBytes("export_9.zip", archive)], d);
    expect(out.unreadable).toEqual([]);
    expect(parsedNames).toEqual(["export_9.zip/export_9/activities/2.gpx", "export_9.zip/export_9/activities/1.fit"]);
    expect(saved.map((s) => [s.title, s.sport, s.totals.distanceM])).toEqual([
      ["Do pracy", "ride", 12000],
      ["Bieg, spokojnie", "run", 8000],
    ]);
  });

  it("skips duplicates of saved workouts and within the batch, but keeps distinct workouts starting within 60 s", async () => {
    const { repo, saved } = fakeRepo([
      { id: "old", source: "fit", started_at: "2026-12-01T07:00:00Z", distance_m: 10_000 },
      { id: "manual", source: "manual", started_at: "2026-12-05T07:00:00Z", distance_m: 5_000 },
    ]);
    const { d } = deps(repo);
    const out = await runBatchImport(
      [
        pickedFromBytes("same-as-saved.gpx", act("2026-12-01T07:00:30Z", 10_050)),
        pickedFromBytes("warmup.gpx", act("2026-12-01T07:00:20Z", 2_000)),
        pickedFromBytes("twice-1.gpx", act("2026-12-02T07:00:00Z", 6_000)),
        pickedFromBytes("twice-2.gpx", act("2026-12-02T07:00:10Z", 6_020)),
        pickedFromBytes("manual-day.gpx", act("2026-12-05T07:00:00Z", 5_000)),
      ],
      d,
    );
    expect(out.duplicates).toBe(2);
    expect(saved.map((s) => s.startedAt)).toEqual(["2026-12-01T07:00:20Z", "2026-12-02T07:00:00Z", "2026-12-05T07:00:00Z"]);
  });

  it("keeps effort ratings from the watch and counts them; the Strava name wins over the workout name", async () => {
    const csv = ["Activity ID,Activity Date,Activity Name,Activity Type,Filename", '1,"Dec 1, 2026, 7:00:00 AM",Tor z klubem,Run,activities/1.fit'].join("\n");
    const archive = zip([
      { name: "activities.csv", data: text(csv) },
      { name: "activities/1.fit", data: act("2026-12-01T07:00:00Z", 8000) },
    ]);
    const { repo, saved } = fakeRepo();
    const { d } = deps(repo, {
      parse: async (input) => ({ ...parsedFrom(input), title: "Interwały", rpe: input.name.endsWith("unrated.fit") ? null : 7 }),
    });
    const files = [pickedFromBytes("strava.zip", archive), pickedFromBytes("b.fit", act("2026-12-02T07:00:00Z", 5000)), pickedFromBytes("unrated.fit", act("2026-12-03T07:00:00Z", 5000))];
    const out = await runBatchImport(files, d);
    expect(out.added).toHaveLength(3);
    expect(out.rated).toBe(2);
    expect(Object.fromEntries(saved.map((s) => [s.startedAt.slice(8, 10), [s.title, s.rpe]]))).toEqual({
      "01": ["Tor z klubem", 7],
      "02": ["Interwały", 7],
      "03": ["Interwały", null],
    });
  });

  it("waits for the server limit instead of marking files unreadable", async () => {
    const { repo } = fakeRepo();
    let calls = 0;
    let slept = 0;
    const { d, progress } = deps(repo, {
      parse: async (input) => {
        calls++;
        if (calls === 1) throw new RateLimitedError(3);
        return parsedFrom(input);
      },
      sleep: async () => void slept++,
    });
    const out = await runBatchImport([pickedFromBytes("a.fit", act("2026-12-01T07:00:00Z", 1000))], d);
    expect(out.unreadable).toEqual([]);
    expect(out.added).toHaveLength(1);
    expect(slept).toBe(3);
    expect(progress.filter((p) => p.waitS !== null).map((p) => p.waitS)).toEqual([3, 2, 1]);
  });

  it("gives up on a file after many limits in a row, and stops on request (also while waiting)", async () => {
    const { repo } = fakeRepo();
    const always = deps(repo, {
      parse: async () => {
        throw new RateLimitedError(1);
      },
    });
    const out = await runBatchImport([pickedFromBytes("a.fit", act("2026-12-01T07:00:00Z", 1000))], always.d);
    expect(out.unreadable).toEqual([{ name: "a.fit", code: "RATE_LIMITED" }]);

    let stop = false;
    const stopping = deps(repo, {
      parse: async () => {
        stop = true;
        throw new RateLimitedError(30);
      },
      shouldStop: () => stop,
    });
    const files = [pickedFromBytes("a.fit", act("2026-12-01T07:00:00Z", 1000)), pickedFromBytes("b.fit", act("2026-12-02T07:00:00Z", 1000))];
    const stopped = await runBatchImport(files, stopping.d);
    expect(stopped).toMatchObject({ stopped: true, added: [], unreadable: [] });
  });

  it("reports broken archives, oversized files and unreadable entries without throwing", async () => {
    const { repo } = fakeRepo();
    const huge: PickedFile = {
      name: "huge.fit",
      size: 31 * 1024 * 1024,
      read: () => {
        throw new Error("must not be read");
      },
    };
    // gzip magic, then garbage: the browser inflater fails, the file is reported, the batch goes on
    const brokenGz = Uint8Array.from([0x1f, 0x8b, 0x08, 0, 0, 0, 0, 0, 0, 3, 9, 9, 9, 9, 1, 2, 3, 4, 5, 0, 0, 0]);
    const archive = zip([{ name: "activities/bad.gpx.gz", data: brokenGz }]);
    const { d } = deps(repo);
    const out = await runBatchImport([pickedFromBytes("bad.zip", new Uint8Array([0x50, 0x4b, 1, 2, 3, 4, 5])), huge, pickedFromBytes("s.zip", archive)], d);
    expect(out.unreadable).toEqual([
      { name: "bad.zip", code: "CORRUPT" },
      { name: "huge.fit", code: "TOO_BIG" },
      { name: "s.zip/activities/bad.gpx.gz", code: "CORRUPT" },
    ]);
  });
});

describe("helpers", () => {
  it("unwraps a .gz activity file and leaves others alone", async () => {
    const plain = { name: "a.gpx", bytes: text("<gpx/>") };
    expect(await unwrapGzip(plain, gunzip)).toBe(plain);
    const packed = await unwrapGzip({ name: "dir/1.gpx.gz", bytes: gz("<gpx/>") }, gunzip);
    expect(packed.name).toBe("dir/1.gpx");
    expect(new TextDecoder().decode(packed.bytes)).toBe("<gpx/>");
  });

  it("maps zip error codes to user-facing codes", () => {
    expect(zipErrorCode(new ZipError("ENCRYPTED"))).toBe("ZIP_UNSUPPORTED");
    expect(zipErrorCode(new ZipError("TOO_BIG"))).toBe("TOO_BIG");
    expect(zipErrorCode(new ZipError("ZIP64"))).toBe("ZIP_TOO_LARGE");
    expect(zipErrorCode(new ZipError("TOO_MANY_ENTRIES"))).toBe("ZIP_TOO_LARGE");
    expect(zipErrorCode(new RangeError("Array buffer allocation failed"))).toBe("ZIP_TOO_LARGE");
    expect(zipErrorCode(new Error("x"))).toBe("CORRUPT");
  });
});
