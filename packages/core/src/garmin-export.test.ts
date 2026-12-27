import { describe, expect, it } from "vitest";
import { garminActivityIndex, isGarminActivityList, parseGarminActivityList } from "./garmin-export";

const at = (iso: string) => Date.parse(iso);

describe("Garmin activity list", () => {
  it("recognises the file by its name only", () => {
    expect(isGarminActivityList("DI_CONNECT/DI-Connect-Fitness/runner_0_summarizedActivities.json")).toBe(true);
    expect(isGarminActivityList("DI_CONNECT/DI-Connect-Fitness/runner_gear.json")).toBe(false);
  });

  it("reads name, sport and effort rating, wrapped or plain; skips rows without a start", () => {
    const rows = [
      { name: "  Bieg   nad Wisłą ", activityType: "running", beginTimestamp: at("2026-05-01T06:00:00Z"), workoutRpe: 40 },
      { name: "", activityType: "no_such_type", startTimeGmt: at("2026-05-02T06:00:00Z") },
      { name: "no start", activityType: "running" },
      "garbage",
    ];
    const expected = [
      { startMs: at("2026-05-01T06:00:00Z"), name: "Bieg nad Wisłą", sport: "run", rpe: 4 },
      { startMs: at("2026-05-02T06:00:00Z"), name: null, sport: null, rpe: null },
    ];
    expect(parseGarminActivityList([{ summarizedActivitiesExport: rows }])).toEqual(expected);
    expect(parseGarminActivityList({ summarizedActivitiesExport: rows })).toEqual(expected);
    expect(parseGarminActivityList(rows)).toEqual(expected);
    expect(parseGarminActivityList("x")).toEqual([]);
  });

  it("finds the closest activity within a minute", () => {
    const meta = (iso: string, name: string) => ({ startMs: at(iso), name, sport: null, rpe: null });
    const index = garminActivityIndex([meta("2026-05-01T06:00:00Z", "a"), meta("2026-05-01T06:00:50Z", "b")]);
    expect(index.find("2026-05-01T06:00:40Z")?.name).toBe("b");
    expect(index.find("2026-05-01T05:59:10Z")?.name).toBe("a");
    expect(index.find("2026-05-01T06:02:00Z")).toBeNull();
    expect(index.find("garbage")).toBeNull();
  });
});
