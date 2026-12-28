import { describe, expect, it } from "vitest";
import { createActivitiesRepo } from "./activities";
import { createPlanRepo } from "./plan";
import { loadRaceHub, raceHubKeySessions } from "./race-hub";
import { createRacesRepo } from "./races";
import { memoryStore } from "./store";

const today = "2026-05-10";

describe("raceHubKeySessions", () => {
  it("recognises catalogue units of stored plan rows, planned and done", async () => {
    const store = memoryStore();
    const race = await createRacesRepo(store).add({ name: "Test", raceDate: "2026-05-24", distanceKm: 10, priority: "A" });
    await createPlanRepo(store).replacePlanned("2026-05-01", "2026-05-23", [
      { day: "2026-05-05", unit: "P1", title: "Bieg progowy", distanceKm: 10 },
      { day: "2026-05-14", unit: "D1", title: "Wybieganie", distanceKm: 14 },
      { day: "2026-05-19", unit: "P1", title: "Bieg progowy", distanceKm: 10 },
    ]);
    // No effort given: only the plan says that this run was a hard session.
    await createActivitiesRepo(store).addManual({ started_at: "2026-05-05T06:00:00.000Z", local_date: "2026-05-05", sport: "run", title: "Bieg", duration_s: 3000, distance_m: 10000 });

    const hub = await loadRaceHub(store, race.id, today);
    expect(raceHubKeySessions(hub!, today)).toEqual({
      long: { last: null, planned: { date: "2026-05-14", daysBeforeRace: 10 } },
      hard: { last: { date: "2026-05-05", daysAgo: 5, distanceKm: 10 }, planned: { date: "2026-05-19", daysBeforeRace: 5 } },
    });
  });
});
