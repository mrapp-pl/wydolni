import { deflateRawSync, gunzipSync, gzipSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { ActivityImport, ParsedActivity } from "@wydolni/core/activity-model";
import { ActivityParseError, prepareImport } from "@wydolni/core/activity-model";
import { ZipError, crc32 } from "@wydolni/core/activity-zip";
import { createActivitiesRepo, type ActivitiesRepo, type ActivityRow } from "@wydolni/data/activities";
import { memoryStore } from "@wydolni/data/store";
import { AccountDataError } from "@wydolni/data/supabase";
import { ConnectionError, RateLimitedError, pickedFromBytes, runBatchImport, unwrapGzip, zipErrorCode, type BatchDeps, type BatchProgress, type ImportInput, type PickedFile } from "./batch-import";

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

/** A minimal real FIT file: `file_id` and one `session` (start, distance, effort rating ×10). */
function fit(o: { type: number | null; start?: string; distanceM?: number; rpe?: number }): Uint8Array {
  const u32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  const body = [0x40, 0, 0, 0, 0, 1, 0, 1, 0, 0, o.type ?? 255];
  if (o.start) {
    const start = (Date.parse(o.start) - Date.UTC(1989, 11, 31)) / 1000;
    body.push(0x41, 0, 0, 18, 0, 3, 2, 4, 0x86, 9, 4, 0x86, 193, 1, 2, 1, ...u32(start), ...u32((o.distanceM ?? 0) * 100), o.rpe ?? 255);
  }
  return Uint8Array.from([12, 16, 0, 0, ...u32(body.length), 0x2e, 0x46, 0x49, 0x54, ...body, 0, 0]);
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
  const again: ActivityImport[] = [];
  const updates: { id: string; patch: Record<string, unknown> }[] = [];
  const repo: BatchDeps["repo"] = {
    list: async () => existing as ActivityRow[],
    unfinishedImports: async () => [],
    addImported: (async (data: ActivityImport) => {
      saved.push(data);
      return { activity: { id: `id${saved.length}` }, stream: {} };
    }) as unknown as ActivitiesRepo["addImported"],
    addImportedAgain: (async (data: ActivityImport) => {
      again.push(data);
      return repo.addImported(data);
    }) as unknown as ActivitiesRepo["addImportedAgain"],
    completeImport: (async (id: string) => ({ activity: { id }, stream: {} })) as unknown as ActivitiesRepo["completeImport"],
    mergeUnfinished: async () => {},
    update: (async (id: string, patch: Record<string, unknown>) => void updates.push({ id, patch })) as unknown as ActivitiesRepo["update"],
  };
  return { repo, saved, again, updates };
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
    expect(progress.at(-1)).toEqual({ done: 3, total: 3, waitS: null });
    expect(progress.every((p) => p.total === 0 || p.total === 3)).toBe(true);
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
    expect(stopped).toMatchObject({ stopped: "user", added: [], unreadable: [] });
  });

  it("a nested archive too big for memory is read by ranges, stored or compressed", async () => {
    // Over 8 MB inside: one incompressible filler plus the workout.
    const filler = new Uint8Array(9 * 1024 * 1024);
    for (let i = 0; i < filler.length; i += 4) filler[i] = (i * 2654435761) >>> 24;
    for (const deflate of [false, true]) {
      const inner = zip([{ name: "filler.bin", data: filler }, { name: "b.fit", data: act("2026-12-02T07:00:00Z", 5000), deflate: true }]);
      const outer = pickedFromBytes("export.zip", zip([{ name: "DI-Connect-Uploaded-Files/part1.zip", data: inner, deflate }]));
      let largest = 0;
      const source: PickedFile = { ...outer, read: (offset, length) => ((largest = Math.max(largest, length)), outer.read(offset, length)) };
      const { repo, saved } = fakeRepo();
      const out = await runBatchImport([source], deps(repo).d);
      expect(out.unreadable).toEqual([]);
      expect(saved.map((s) => s.startedAt)).toEqual(["2026-12-02T07:00:00Z"]);
      expect(largest).toBeLessThanOrEqual(4 * 1024 * 1024);
    }
  });

  it("never sends FIT files that are not workouts or are already saved, and counts them apart from unreadable ones", async () => {
    const { repo, saved } = fakeRepo([{ id: "old", source: "fit", started_at: "2026-12-01T07:00:00Z", distance_m: 10_000, title: "Mój bieg", rpe: null }]);
    const { d, parsedNames } = deps(repo, {
      parse: async (input) => {
        parsedNames.push(input.name);
        throw new ActivityParseError("NOT_ACTIVITY");
      },
    });
    const files = [
      pickedFromBytes("monitoring.fit", fit({ type: 32 })),
      pickedFromBytes("again.fit", fit({ type: 4, start: "2026-12-01T07:00:10Z", distanceM: 10_020, rpe: 60 })),
      pickedFromBytes("unknown.fit", fit({ type: null })),
    ];
    const out = await runBatchImport(files, d);
    expect(parsedNames).toEqual(["unknown.fit"]);
    expect(out).toMatchObject({ added: [], skipped: 2, duplicates: 1, unreadable: [], filled: [{ id: "old", values: { rpe: 6 } }] });
    expect(saved).toEqual([]);
  });

  it("names Garmin workouts from the activity list of the archive and notices its health files", async () => {
    const list = [{ summarizedActivitiesExport: [{ name: "Warszawa – tempo", activityType: "trail_running", beginTimestamp: Date.parse("2026-12-01T07:00:05Z"), workoutRpe: 70 }] }];
    const archive = zip([
      { name: "DI_CONNECT/DI-Connect-Fitness/x_0_summarizedActivities.json", data: text(JSON.stringify(list)), deflate: true },
      { name: "DI_CONNECT/DI-Connect-Wellness/2026_sleepData.json", data: text("[]") },
      { name: "a.fit", data: act("2026-12-01T07:00:00Z", 8000) },
      { name: "b.fit", data: act("2026-12-02T07:00:00Z", 8000) },
    ]);
    const { repo, saved } = fakeRepo();
    const out = await runBatchImport([pickedFromBytes("garmin.zip", archive)], deps(repo).d);
    expect(saved.map((s) => [s.title, s.sport, s.rpe])).toEqual([["Warszawa – tempo", "trail_run", 7], [null, "run", null]]);
    expect(out).toMatchObject({ rated: 1, health: true });
  });

  it("a second copy fills only a blank name or rating; what the user already has stays", async () => {
    const { repo, updates } = fakeRepo([
      { id: "blank", source: "fit", started_at: "2026-12-01T07:00:00Z", distance_m: 8000, title: null, rpe: 6 },
      { id: "named", source: "fit", started_at: "2026-12-02T07:00:00Z", distance_m: 8000, title: "Moja nazwa", rpe: 3 },
    ]);
    const { d } = deps(repo, { parse: async (input) => ({ ...parsedFrom(input), title: "Ze Stravy", rpe: 9 }) });
    const files = [pickedFromBytes("1.gpx", act("2026-12-01T07:00:00Z", 8000)), pickedFromBytes("2.gpx", act("2026-12-02T07:00:00Z", 8000))];
    const out = await runBatchImport(files, d);
    expect(updates).toEqual([{ id: "blank", patch: { title: "Ze Stravy" } }]);
    expect(out).toMatchObject({ added: [], duplicates: 2, filled: [{ id: "blank", values: { title: "Ze Stravy" } }] });
  });

  it("two copies handled at the same time are saved once", async () => {
    const { repo, saved } = fakeRepo();
    const { d } = deps(repo, { parallel: 4 });
    const out = await runBatchImport([1, 2, 3, 4].map((i) => pickedFromBytes(`${i}.gpx`, act(`2026-12-01T07:00:0${i}Z`, 8000))), d);
    expect(saved).toHaveLength(1);
    expect(out).toMatchObject({ duplicates: 3, unreadable: [] });
  });

  it("a workout synced from Strava, which expires, does not stop the user's own file", async () => {
    const { repo } = fakeRepo([{ id: "s", source: "strava", started_at: "2026-12-01T07:00:00Z", distance_m: 8000 }]);
    expect((await runBatchImport([pickedFromBytes("1.gpx", act("2026-12-01T07:00:00Z", 8000))], deps(repo).d)).added).toHaveLength(1);
  });

  describe("when saving or the network fails", () => {
    const files = Array.from({ length: 6 }, (_, i) => pickedFromBytes(`${i}.gpx`, act(`2026-12-0${i + 1}T07:00:00Z`, 5000)));
    const dbError = (code: string) => new AccountDataError("activities", code, "x");
    /** The first `count` saves fail with `error`. */
    const failing = (error: Error, count: number) => {
      const fake = fakeRepo();
      let calls = 0;
      const add = fake.repo.addImported;
      fake.repo.addImported = async (data) => {
        if (calls++ < count) throw error;
        return add(data);
      };
      return fake;
    };

    /** The real repository on a device store; `cut` = a workout saved without its samples. */
    async function journal() {
      const repo = createActivitiesRepo(memoryStore());
      const run = (startedAt: string, distance: number, name = "run.gpx", extra: Partial<BatchDeps> = {}) => runBatchImport([pickedFromBytes(name, act(startedAt, distance))], deps(repo, extra).d);
      const cut = async (startedAt: string, distance: number) => {
        const [id] = (await run(startedAt, distance)).added;
        await repo.streams.removeIn("activity_id", [id!]);
        return id!;
      };
      return { repo, run, cut };
    }

    it("a workout left without its samples is completed by another copy of the same run (+2 s, +1 %)", async () => {
      const { repo, run, cut } = await journal();
      const id = await cut("2026-12-01T07:00:00Z", 10_000);
      await repo.update(id, { title: "Moja nazwa", notes: "wiatr" });
      const other = await run("2026-12-01T07:00:02Z", 10_100);
      expect(other).toMatchObject({ added: [], completed: [id], duplicates: 0 });
      expect(await repo.list()).toMatchObject([{ id, title: "Moja nazwa", notes: "wiatr", distance_m: 10_100 }]);
      expect(await repo.getStream(id)).not.toBeNull();
      expect(await run("2026-12-01T07:00:00Z", 10_000)).toMatchObject({ added: [], completed: [], duplicates: 1 });
      expect(await repo.list()).toHaveLength(1);
    });

    it("an unfinished copy next to a whole one goes away, and its title is kept", async () => {
      const { repo, run, cut } = await journal();
      const half = await cut("2026-12-01T07:00:00Z", 10_000);
      await repo.update(half, { title: "Moja nazwa" });
      const { activity: whole } = await repo.addImported(prepareImport(parsedFrom({ name: "x.gpx", bytes: act("2026-12-01T07:00:02Z", 10_100) })));
      expect(await run("2026-12-01T07:00:00Z", 10_000)).toMatchObject({ added: [], completed: [], duplicates: 1 });
      expect(await repo.list()).toMatchObject([{ id: whole.id, title: "Moja nazwa" }]);
    });

    it("an old unfinished workout is found among many newer ones", async () => {
      const { repo, run, cut } = await journal();
      const id = await cut("2026-10-01T07:00:00Z", 10_000);
      for (let day = 1; day <= 25; day++) await run(`2026-11-${String(day).padStart(2, "0")}T07:00:00Z`, 8000);
      expect(await run("2026-10-01T07:00:00Z", 10_000)).toMatchObject({ completed: [id], duplicates: 0 });
      expect(await repo.unfinishedImports()).toEqual([]);
    });

    it("a workout whose samples were lost in this very import is completed by the next copy in it", async () => {
      const { repo } = await journal();
      const insert = repo.streams.insert;
      const remove = repo.activities.remove;
      let offline = true;
      repo.streams.insert = (row) => (offline ? Promise.reject(dbError("")) : insert(row));
      repo.activities.remove = (id) => (offline ? Promise.reject(dbError("")) : remove(id));
      const copies = [pickedFromBytes("garmin.gpx", act("2026-12-01T07:00:00Z", 10_000)), pickedFromBytes("strava.gpx", act("2026-12-01T07:00:02Z", 10_100))];
      const { d } = deps(repo, {
        parse: async (input) => {
          if (input.name === "strava.gpx") offline = false;
          return parsedFrom(input);
        },
      });
      const out = await runBatchImport(copies, d);
      expect(out).toMatchObject({ stopped: null, unreadable: [], duplicates: 1 });
      expect(await repo.list()).toHaveLength(1);
      expect(await repo.unfinishedImports()).toEqual([]);
    });

    it.each([false, true])("files that never get through do not keep new ones out (server answered: %s)", async (answered) => {
      const { repo } = await journal();
      const parse = async (input: { name: string; bytes: Uint8Array }) => {
        if (input.name.startsWith("bad")) throw new ConnectionError(answered);
        return parsedFrom(input);
      };
      const day = (n: number) => act(`2026-12-0${n}T07:00:00Z`, 5000);
      const bad = [1, 2, 3].map((n) => pickedFromBytes(`bad${n}.gpx`, day(n)));
      const first = [...bad, ...[4, 5, 6].map((n) => pickedFromBytes(`${n}.gpx`, day(n)))];
      const failed = ["bad1.gpx", "bad2.gpx", "bad3.gpx"].map((name) => ({ name, code: "CONNECTION" }));
      const one = await runBatchImport(first, deps(repo, { parse }).d);
      expect(one).toMatchObject({ stopped: null, unreadable: failed });
      expect(one.added).toHaveLength(3);
      const two = await runBatchImport([...first, pickedFromBytes("7.gpx", day(7)), pickedFromBytes("8.gpx", day(8))], deps(repo, { parse }).d);
      expect(two).toMatchObject({ stopped: null, duplicates: 3, unreadable: failed });
      expect(two.added).toHaveLength(2);
    });

    it("a refused row is one bad file, the rest goes on", async () => {
      const { repo } = failing(dbError("23514"), 1);
      const out = await runBatchImport(files, deps(repo).d);
      expect(out).toMatchObject({ stopped: null, unreadable: [{ name: "0.gpx", code: "REJECTED" }] });
      expect(out.added).toHaveLength(5);
    });

    it("a short outage is waited out, clearing a half-saved workout first", async () => {
      const { repo, again } = failing(dbError(""), 2);
      const out = await runBatchImport(files, deps(repo).d);
      expect(out).toMatchObject({ stopped: null, unreadable: [] });
      expect(out.added).toHaveLength(6);
      expect(again).toHaveLength(2);
    });

    it.each([
      ["connection", dbError("")],
      ["session", dbError("401")],
      ["storage", Object.assign(new Error("full"), { name: "QuotaExceededError" })],
    ] as const)("ends with the reason %s and blames no file", async (reason, error) => {
      const { repo } = failing(error, Infinity);
      const out = await runBatchImport(files, deps(repo).d);
      expect(out).toMatchObject({ stopped: reason, added: [], unreadable: [] });
    });

    it("files skipped without the network do not hide an outage", async () => {
      const { repo } = failing(dbError(""), Infinity);
      const mixed = files.flatMap((f, i) => [f, pickedFromBytes(`${i}-monitoring.gpx`, fit({ type: 32 }))]);
      expect(await runBatchImport(mixed, deps(repo).d)).toMatchObject({ stopped: "connection", unreadable: [], skipped: 5 });
    });

    it("a server that cannot be reached stops the import too", async () => {
      const { d } = deps(fakeRepo().repo, {
        parse: async () => {
          throw new ConnectionError();
        },
      });
      expect(await runBatchImport(files, d)).toMatchObject({ stopped: "connection", added: [], unreadable: [] });
    });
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
