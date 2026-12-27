import { describe, expect, it } from "vitest";
import { createCoachZonesRepo, type CoachZonesInput } from "./coach-zones";
import { LOCAL_USER_ID } from "./index";
import { athleteInputFromZones, isCoachVersion, type ZonesRow } from "./profile";
import type { WydolniClient } from "./supabase";

const ATHLETE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COACH = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const TODAY = "2026-12-22";
type Row = Record<string, unknown>;

/** One table with the coach's RLS: reads the athlete's rows, inserts when `canWrite`, refuses update and delete. */
function fake(rows: Row[], opts: { canWrite?: boolean; error?: { code: string; message: string } } = {}) {
  const inserted: Row[] = [];
  const ops: string[] = [];
  const client = {
    from: () => {
      let op = "select";
      let owner: unknown = null;
      const q = {
        select: () => q,
        insert: (row: Row) => { op = "insert"; inserted.push(row); return q; },
        update: () => { op = "update"; return q; },
        delete: () => { op = "delete"; return q; },
        eq: (column: string, value: unknown) => { if (column === "user_id") owner = value; return q; },
        order: () => q,
        range: () => q,
        single: () => q,
        then: (f: (v: unknown) => unknown) => {
          ops.push(op);
          if (op === "insert") {
            if (opts.error) return Promise.resolve({ data: null, error: opts.error }).then(f);
            if (opts.canWrite === false) return Promise.resolve({ data: null, error: { code: "42501", message: "rls" } }).then(f);
            return Promise.resolve({ data: { id: "new" }, error: null }).then(f);
          }
          return Promise.resolve({ data: rows.filter((r) => r.user_id === owner), error: null }).then(f);
        },
      };
      return q;
    },
  };
  return { client: client as unknown as WydolniClient, inserted, ops };
}

const version = (id: string, validFrom: string, over: Row = {}): Row => ({
  id, user_id: ATHLETE, valid_from: validFrom, created_at: `${validFrom}T10:00:00.000Z`, created_by: ATHLETE, hr_max: 190, ...over,
});
const input = (over: Partial<CoachZonesInput> = {}): CoachZonesInput => ({
  validFrom: "2026-12-15", source: "lab_test", hrMax: 188, lthr: 171, lt1Hr: 152, lt2Hr: 172, lt2PaceSecPerKm: 230, hrZones: { source: "lab", zones: [] }, ...over,
});

describe("createCoachZonesRepo", () => {
  it("reads the athlete's history (newest first), the version in force and who added each one", async () => {
    const { client } = fake([version("v1", "2026-10-01"), version("v2", "2026-12-01", { created_by: COACH }), version("v3", "2027-01-10"), version("x", "2026-12-02", { user_id: "other" })]);
    const { history, current } = await createCoachZonesRepo(client, ATHLETE, COACH).load(TODAY);
    expect(history.map((r) => r.id)).toEqual(["v3", "v2", "v1"]);
    expect(current?.id).toBe("v2");
    expect(history.map(isCoachVersion)).toEqual([false, true, false]);
  });

  it("adds a version for the athlete signed by the coach; never sends the race result, paces or a note", async () => {
    const { client, inserted, ops } = fake([version("v1", "2026-10-01")]);
    const result = await createCoachZonesRepo(client, ATHLETE, COACH).add(input(), "v1", TODAY);
    expect(result).toEqual({ ok: true, data: { id: "new" } });
    expect(inserted).toEqual([
      {
        user_id: ATHLETE, created_by: COACH, valid_from: "2026-12-15", source: "lab_test", hr_max: 188, lthr: 171,
        lt1_hr: 152, lt2_hr: 172, lt2_pace_s_per_km: 230, hr_zones: { source: "lab", zones: [] },
      },
    ]);
    expect(ops).toEqual(["select", "insert"]);
  });

  it("the athlete saved a newer version meanwhile: nothing is sent, the coach has to look again", async () => {
    const { client, inserted } = fake([version("v1", "2026-10-01"), version("v2", "2026-12-20")]);
    const repo = createCoachZonesRepo(client, ATHLETE, COACH);
    expect(await repo.add(input(), "v1", TODAY)).toEqual({ ok: false, reason: "changed" });
    expect(await repo.add(input(), null, TODAY)).toEqual({ ok: false, reason: "changed" });
    expect(inserted).toEqual([]);
  });

  it("a form without results is not sent; the athlete's base result never decides the source", async () => {
    const { client, inserted } = fake([]);
    const repo = createCoachZonesRepo(client, ATHLETE, COACH);
    expect(await repo.add({ validFrom: TODAY, source: "race", hrZones: null }, null, TODAY)).toEqual({ ok: false, reason: "empty" });
    expect(inserted).toEqual([]);
    await repo.add({ validFrom: TODAY, source: "race", hrMax: 188 }, null, TODAY);
    expect(inserted[0]).toMatchObject({ source: "manual", hr_max: 188, lthr: null, hr_zones: null });
  });

  it("a future date is refused here and by the database; a withdrawn permission is no_access", async () => {
    const future = fake([]);
    expect(await createCoachZonesRepo(future.client, ATHLETE, COACH).add(input({ validFrom: "2026-12-23" }), null, TODAY)).toEqual({ ok: false, reason: "date" });
    expect(future.inserted).toEqual([]);
    const server = fake([], { error: { code: "22023", message: "invalid test date" } });
    expect(await createCoachZonesRepo(server.client, ATHLETE, COACH).add(input(), null, TODAY)).toEqual({ ok: false, reason: "date" });
    const denied = fake([], { canWrite: false });
    expect(await createCoachZonesRepo(denied.client, ATHLETE, COACH).add(input(), null, TODAY)).toEqual({ ok: false, reason: "no_access" });
    const broken = fake([], { error: { code: "08006", message: "connection lost" } });
    expect(await createCoachZonesRepo(broken.client, ATHLETE, COACH).add(input(), null, TODAY)).toEqual({ ok: false, reason: "failed" });
  });
});

describe("isCoachVersion", () => {
  it("own version = the owner's id; a deleted coach account leaves an empty author", () => {
    expect(isCoachVersion({ created_by: LOCAL_USER_ID })).toBe(false);
    expect(isCoachVersion({ created_by: COACH })).toBe(true);
    expect(isCoachVersion({ created_by: null })).toBe(true);
  });
});

describe("hr_zones written by a coach is checked on read", () => {
  it("only six ordered whole limits count; anything else falls back to calculated zones", () => {
    const row = (hr_zones: unknown) => ({ ...version("v", TODAY), hr_zones }) as unknown as ZonesRow;
    const limits = [110, 140, 152, 165, 176, 190];
    expect(athleteInputFromZones(row({ report: limits }))?.hrReport).toEqual(limits);
    for (const bad of [null, "x", [], { report: "110" }, { report: [110, 140] }, { report: [...limits].reverse() }, { report: [1, 2, 3, 4, 5, 6] }, { report: ["110", "140", "152", "165", "176", "190"] }, { report: { length: 6 } }]) {
      expect(athleteInputFromZones(row(bad))?.hrReport).toBeUndefined();
    }
  });
});
