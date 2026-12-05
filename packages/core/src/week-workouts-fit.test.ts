import { Decoder, Stream } from "@garmin/fitsdk";
import { describe, expect, it } from "vitest";
import { extractZipEntry, listZipEntries } from "./activity-zip";
import { weekWorkoutsFit, weekWorkoutsZip, type WeekPlanDay } from "./week-workouts-fit";

const base = { t10k: 240, level: "C" as const, target: "pace" as const, hrZones: null };
const WEEK: WeekPlanDay[] = [
  { ...base, date: "2026-12-07", unitCode: "E1", title: "10 km easy", distanceKm: 10 },
  { ...base, date: "2026-12-08", unitCode: null, title: null, distanceKm: 0 },
  { ...base, date: "2026-12-09", unitCode: "P4", title: "5×2 km", distanceKm: 15 },
  { ...base, date: "2026-12-10", unitCode: "E1", title: "10 km easy", distanceKm: 10 },
  { ...base, date: "2026-12-13", unitCode: null, title: "Półmaraton", distanceKm: 21.1, isRace: true },
];

function decode(bytes: Uint8Array) {
  const stream = Stream.fromByteArray(bytes);
  expect(Decoder.isFIT(stream)).toBe(true);
  const decoder = new Decoder(stream);
  expect(decoder.checkIntegrity()).toBe(true);
  return decoder.read({ convertTypesToStrings: true }).messages;
}

describe("weekWorkoutsFit", () => {
  const result = weekWorkoutsFit(WEEK);

  it("makes one valid FIT per structured day and skips rest and race days with a reason", () => {
    expect(result.files).toHaveLength(3);
    expect(result.skipped).toEqual([
      { date: "2026-12-08", reason: "rest" },
      { date: "2026-12-13", reason: "race" },
    ]);
    for (const f of result.files) expect(decode(f.bytes).fileIdMesgs?.[0]).toMatchObject({ type: "workout" });
  });

  it("uses unique ASCII-safe date-prefixed filenames", () => {
    const names = result.files.map((f) => f.filename);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n).toMatch(/^2026-12-\d{2}-[a-z0-9-]+(?:-\d+)?\.fit$/);
    expect(names[0]!.startsWith("2026-12-07-")).toBe(true);
  });

  it("encodes interval steps (repeat) for the interval day", () => {
    const messages = decode(result.files[1]!.bytes);
    expect(messages.workoutMesgs?.[0]?.wktName).toMatch(/^12-09 /);
    expect(messages.workoutStepMesgs?.some((m) => m.durationType === "repeatUntilStepsCmplt")).toBe(true);
  });

  it("de-duplicates clashing names on the same date", () => {
    const twice = weekWorkoutsFit([WEEK[0]!, { ...WEEK[0]! }]);
    expect(twice.files.map((f) => f.filename)).toEqual(["2026-12-07-e1-10-km-easy.fit", "2026-12-07-e1-10-km-easy-2.fit"]);
  });

  it("skips invalid dates and reports unstructured days", () => {
    const r = weekWorkoutsFit([{ ...WEEK[0]!, date: "2026-02-30" }, { ...WEEK[0]!, date: "7.12.2026" }]);
    expect(r.files).toHaveLength(0);
    expect(r.skipped.map((s) => s.reason)).toEqual(["invalid-date", "invalid-date"]);
  });

  it("is deterministic", () => {
    expect(weekWorkoutsFit(WEEK).files.map((f) => [...f.bytes])).toEqual(result.files.map((f) => [...f.bytes]));
  });
});

describe("weekWorkoutsZip", () => {
  it("packs the files into a ZIP the reader accepts, and returns null for an empty week", async () => {
    const result = weekWorkoutsFit(WEEK);
    const zip = weekWorkoutsZip(result, new Date("2026-12-07T00:00:00Z"))!;
    const entries = listZipEntries(zip);
    expect(entries.map((e) => e.name)).toEqual(result.files.map((f) => f.filename));
    const first = await extractZipEntry(zip, entries[0]!, () => {
      throw new Error("stored entries need no inflate");
    });
    expect(first).toEqual(result.files[0]!.bytes);
    expect(weekWorkoutsZip({ files: [], skipped: [] }, new Date())).toBeNull();
  });
});
