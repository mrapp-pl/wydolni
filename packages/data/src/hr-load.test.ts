import { describe, expect, it } from "vitest";
import { addDays } from "@wydolni/core/calendar";
import { createConsentsRepo } from "./consents";
import { loadHrLoadInputs } from "./hr-load";
import { createProfileRepo } from "./profile";
import { memoryStore } from "./store";
import { createWellnessRepo } from "./wellness";

const TODAY = "2026-12-20";

async function setup({ zones = true, days = 5, consent = true } = {}) {
  const store = memoryStore();
  if (zones) {
    await createProfileRepo(store).addVersion({ validFrom: "2026-11-01", source: "manual", hrMax: 190, lthr: 170, paceZones: { basis: null, t10k: null } });
  }
  const wellness = createWellnessRepo(store);
  for (let i = 1; i <= days; i++) await wellness.saveDay(addDays(TODAY, -i), { resting_hr: 50 });
  if (consent) await createConsentsRepo(store).grant("health_data", { text: "test", channel: "web" });
  return store;
}

const rest = async (store: Awaited<ReturnType<typeof setup>>, options?: { readResting?: boolean }) => {
  const r = await loadHrLoadInputs(store, TODAY, options);
  return r.kind === "ready" ? [r.profile.hrRest, r.profile.assumed.hrRest] : r.kind;
};

describe("loadHrLoadInputs", () => {
  it("reads zones and the average resting heart rate of the last 28 days", async () => {
    expect(await loadHrLoadInputs(await setup(), TODAY)).toEqual({
      kind: "ready",
      profile: { hrMax: 190, hrThreshold: 170, hrRest: 50, assumed: { hrMax: false, hrThreshold: false, hrRest: false } },
    });
  });

  it("assumes the resting heart rate with too few measurements or without the health consent", async () => {
    expect(await rest(await setup({ days: 4 }))).toEqual([60, true]);
    expect(await rest(await setup({ consent: false }))).toEqual([60, true]);
  });

  it("a coach's access decides instead of the consent (which a coach never reads)", async () => {
    expect(await rest(await setup({ consent: false }), { readResting: true })).toEqual([50, false]);
    expect(await rest(await setup(), { readResting: false })).toEqual([60, true]);
  });

  it("takes the lab LT2 before LTHR, also with LTHR empty", async () => {
    for (const lthr of [null, 172]) {
      const store = memoryStore();
      await createProfileRepo(store).addVersion({ validFrom: "2026-11-01", source: "lab_test", hrMax: 190, lthr, lt1Hr: 148, lt2Hr: 166, paceZones: { basis: null, t10k: null } });
      expect(await loadHrLoadInputs(store, TODAY)).toMatchObject({ kind: "ready", profile: { hrThreshold: 166, assumed: { hrThreshold: false } } });
    }
  });

  it("is missing without a zones version", async () => {
    expect(await rest(await setup({ zones: false }))).toBe("missing");
  });
});
