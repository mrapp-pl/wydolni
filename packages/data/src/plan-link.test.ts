import { describe, expect, it } from "vitest";
import { createActivitiesRepo, type ManualActivityInput } from "./activities";
import { createPlanRepo } from "./plan";
import { createPlanLinks } from "./plan-link";
import { memoryStore } from "./store";

const MON = "2026-12-07";
const TUE = "2026-12-08";
const WED = "2026-12-09";

function setup() {
  const store = memoryStore();
  const journal = createActivitiesRepo(store);
  const plan = createPlanRepo(store);
  return {
    store,
    journal,
    plan,
    links: createPlanLinks(store),
    session: (day: string, distanceKm: number | null, durationS?: number) => plan.add({ day, unit: "E1", title: null, distanceKm, durationS }),
    run: (local_date: string, km: number, over: Partial<ManualActivityInput> = {}) =>
      journal.addManual({ started_at: `${local_date}T07:00:00.000Z`, local_date, sport: "run", distance_m: km * 1000, duration_s: Math.round(km * 330), ...over }),
    status: async (id: string) => (await plan.all()).find((d) => d.id === id)?.status,
  };
}

describe("createPlanLinks.afterSave", () => {
  it("links two runs of one day to its two sessions and ticks both", async () => {
    const { links, journal, session, run, status } = setup();
    const long = await session(TUE, 10);
    const short = await session(TUE, 5);
    const morning = await run(TUE, 5.2);
    expect(await links.afterSave(morning)).toMatchObject({ row: { id: short.id }, linked: true });
    const evening = await run(TUE, 9.4);
    expect(await links.afterSave(evening)).toMatchObject({ row: { id: long.id }, linked: true });
    expect((await journal.get(evening.id))?.plan_day_id).toBe(long.id);
    expect([await status(long.id), await status(short.id)]).toEqual(["done", "done"]);
  });

  it("only proposes a session of a neighbouring day and changes nothing", async () => {
    const { links, journal, session, run, status } = setup();
    const monday = await session(MON, 8);
    const late = await run(TUE, 8);
    expect(await links.afterSave(late)).toMatchObject({ row: { id: monday.id }, dayShift: -1, linked: false });
    expect((await journal.get(late.id))?.plan_day_id).toBeNull();
    expect(await status(monday.id)).toBe("planned");
  });

  it("matches a treadmill run by time and leaves other sports alone", async () => {
    const { links, session, run } = setup();
    const easy = await session(TUE, null, 2700);
    expect(await links.afterSave(await run(TUE, 9, { sport: "ride", duration_s: 2700 }))).toBeNull();
    expect(await links.afterSave(await run(TUE, 0, { sport: "treadmill", distance_m: null, duration_s: 2640 }))).toMatchObject({ row: { id: easy.id }, linked: true });
  });
});

describe("createPlanLinks — batch, correction and undo", () => {
  it("links a batch on the same day only, and release puts the sessions back", async () => {
    const { links, journal, session, run, status } = setup();
    const mon = await session(MON, 8);
    const wed = await session(WED, 12);
    const a = await run(MON, 8.1);
    const b = await run(TUE, 12);
    expect(await links.afterBatch([a.id, b.id])).toEqual({ linked: 1, ticked: [{ id: a.id, plan_day_id: mon.id }] });
    expect((await journal.get(a.id))?.plan_day_id).toBe(mon.id);
    expect(await status(wed.id)).toBe("planned");
    await links.release([(await journal.get(a.id))!]);
    expect(await status(mon.id)).toBe("planned");
    await links.restore({ plan_day_id: mon.id });
    expect(await status(mon.id)).toBe("done");
  });

  it("changes the link by hand: the old session is planned again, the new one ticked", async () => {
    const { links, session, run, status } = setup();
    const mon = await session(MON, 8);
    const tue = await session(TUE, 8);
    const first = await run(TUE, 8);
    await links.afterSave(first);
    const linked = await links.change({ ...first, plan_day_id: tue.id }, mon);
    expect(linked.plan_day_id).toBe(mon.id);
    expect([await status(mon.id), await status(tue.id)]).toEqual(["done", "planned"]);
    expect((await links.change(linked, null)).plan_day_id).toBeNull();
    expect(await status(mon.id)).toBe("planned");
  });

  it("keeps the tick when another run was done that day", async () => {
    const { links, session, run, status } = setup();
    const tue = await session(TUE, 8);
    const a = await run(TUE, 8);
    await links.afterSave(a);
    await run(TUE, 7.9);
    await links.release([{ id: a.id, plan_day_id: tue.id }]);
    expect(await status(tue.id)).toBe("done");
  });

  it("a batch reports only the sessions it ticked, not one the runner had ticked before", async () => {
    const { links, journal, plan, session, run, status } = setup();
    const mon = await session(MON, 8);
    const tue = await session(TUE, 8);
    await plan.setStatus(tue.id, "done");
    const a = await run(MON, 8);
    const b = await run(TUE, 8);
    const result = await links.afterBatch([a.id, b.id]);
    expect(result).toEqual({ linked: 2, ticked: [{ id: a.id, plan_day_id: mon.id }] });
    await journal.remove(a.id);
    await journal.remove(b.id);
    await links.release(result.ticked);
    expect([await status(mon.id), await status(tue.id)]).toEqual(["planned", "done"]);
  });

  it("a batch cut off by a lost connection reports what it had linked until then", async () => {
    const { links, store, session, run, status } = setup();
    const [mon, tue] = [await session(MON, 8), await session(TUE, 8)];
    const [a, b] = [await run(MON, 8), await run(TUE, 8)];
    const setItem = store.setItem.bind(store);
    let writes = 0;
    store.setItem = (key, value) => (++writes > 2 ? Promise.reject(new Error("offline")) : setItem(key, value));
    const result = await links.afterBatch([a.id, b.id]);
    store.setItem = setItem;
    // Which of the two comes first does not matter: the report names exactly the one that was ticked.
    const [first, other] = (await status(mon.id)) === "done" ? [{ id: a.id, plan_day_id: mon.id }, tue] : [{ id: b.id, plan_day_id: tue.id }, mon];
    expect(result).toEqual({ linked: 1, ticked: [first] });
    expect(await status(other.id)).toBe("planned");
  });

  it("keeps the runner's own 'changed' when a run is linked and when the link is undone", async () => {
    const { links, plan, session, run, status } = setup();
    const tue = await session(TUE, 8);
    await plan.setStatus(tue.id, "changed");
    const a = await run(TUE, 8);
    expect(await links.afterSave(a)).toMatchObject({ linked: true, row: { status: "changed" } });
    expect(await status(tue.id)).toBe("changed");
    await links.release([{ id: a.id, plan_day_id: tue.id }]);
    expect(await status(tue.id)).toBe("changed");
    await links.change({ ...a, plan_day_id: tue.id }, null);
    expect(await status(tue.id)).toBe("changed");
  });

  it("of two unlinked runs only the closer one is shown with the ticked session", async () => {
    const { links, plan, session, run } = setup();
    const tue = await session(TUE, 8);
    await plan.setStatus(tue.id, "done");
    const close = await run(TUE, 8.1);
    const far = await run(TUE, 6);
    expect((await links.view(close)).obvious).toBe(true);
    expect((await links.view(far)).obvious).toBe(false);
  });

  it("a kept duplicate takes over the link of the deleted copy", async () => {
    const { links, journal, session, run, status } = setup();
    const mon = await session(MON, 8);
    const watch = await run(TUE, 8);
    const copy = await run(TUE, 8.02);
    const linked = await links.change(watch, mon);
    await journal.remove(watch.id);
    await links.handOver(linked, copy);
    expect((await journal.get(copy.id))?.plan_day_id).toBe(mon.id);
    expect(await status(mon.id)).toBe("done");
  });

  it("view: the linked session, the guess and the free sessions nearby, closest first", async () => {
    const { links, journal, session, run } = setup();
    const mon = await session(MON, 8);
    const wed = await session(WED, 15);
    await session("2026-12-20", 8);
    const late = await run(TUE, 8);
    const before = await links.view(late);
    expect(before.linked).toBeNull();
    expect(before.guess).toMatchObject({ row: { id: mon.id }, dayShift: -1 });
    expect(before.choices.map((r) => r.id)).toEqual([mon.id, wed.id]);
    await links.change(late, wed);
    const after = await links.view((await journal.get(late.id))!);
    expect(after.linked?.id).toBe(wed.id);
    expect(after.guess).toBeNull();
    const other = await links.view(await run(TUE, 5));
    expect(other.choices.map((r) => r.id)).toEqual([mon.id]);
  });

  it("never links a row copied from Strava", async () => {
    const { links, session, run } = setup();
    await session(TUE, 8);
    const row = { ...(await run(TUE, 8)), source: "strava" as const };
    expect(await links.afterSave(row)).toBeNull();
    expect((await links.view(row)).guess).toBeNull();
  });
});
