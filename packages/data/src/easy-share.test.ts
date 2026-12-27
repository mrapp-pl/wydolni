import { describe, expect, it } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import { prepareImport } from "@wydolni/core/activity-model";
import { createActivitiesRepo } from "./activities";
import { loadWeeklyEasyShare } from "./easy-share";
import { createProfileRepo } from "./profile";
import { memoryStore, type KeyValueStore } from "./store";

const today = "2026-12-16"; // Wednesday

async function addRun(store: KeyValueStore, day: string, hr: [number, number]) {
  return createActivitiesRepo(store).addImported(
    prepareImport({ format: "fit", sport: "run", title: null, startedAt: `${day}T08:00:00.000Z`, samples: syntheticSamples([{ durationS: 1800, speed: 3, hr }]), laps: [], device: {} }),
  );
}
const withZones = async (store: KeyValueStore) => createProfileRepo(store).addVersion({ validFrom: "2026-01-01", source: "manual", hrMax: 190, paceZones: { basis: null, t10k: null } });

describe("loadWeeklyEasyShare (#2171)", () => {
  it("share per week from the recordings; a week with one run or none stays null", async () => {
    const store = memoryStore();
    await withZones(store);
    await addRun(store, "2026-12-14", [120, 125]);
    await addRun(store, "2026-12-15", [185, 188]);
    await addRun(store, "2026-12-08", [120, 125]);
    const shares = (await loadWeeklyEasyShare(store, today))!;
    expect(shares).toHaveLength(8);
    expect(shares[7]).toBeGreaterThanOrEqual(49);
    expect(shares[7]).toBeLessThanOrEqual(51);
    expect(shares.slice(0, 7)).toEqual(Array(7).fill(null));
  });

  it("null without zones, without heart rate and for Strava rows", async () => {
    const store = memoryStore();
    const a = await addRun(store, "2026-12-14", [120, 125]);
    await addRun(store, "2026-12-15", [120, 125]);
    expect(await loadWeeklyEasyShare(store, today)).toBeNull();
    await withZones(store);
    expect(await loadWeeklyEasyShare(store, today)).not.toBeNull();
    await createActivitiesRepo(store).activities.update(a.activity.id, { source: "strava" });
    expect(await loadWeeklyEasyShare(store, today)).toBeNull();
  });
});
