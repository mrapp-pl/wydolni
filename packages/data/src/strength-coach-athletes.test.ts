import { describe, expect, it } from "vitest";
import { coachDisplayName, listStrengthAthletes } from "./strength-coach";
import type { WydolniClient } from "./supabase";

type Row = Record<string, unknown>;

/** Minimalny klient: `coach_links` i `linked_profiles`; zapisuje filtry, żeby sprawdzić, o co pytamy. */
function fakeClient(seed: { coach_links: Row[]; linked_profiles: Row[] }, error?: { code: string; message: string }) {
  const filters: [string, string, unknown][] = [];
  const client = {
    from(table: "coach_links" | "linked_profiles") {
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => { filters.push([table, c, v]); return q; },
        in: (c: string, v: unknown[]) => { filters.push([table, c, v]); return q; },
        overlaps: (c: string, v: unknown[]) => { filters.push([table, c, v]); return q; },
        then: (f: (v: unknown) => unknown) => Promise.resolve(error ? { data: null, error } : { data: seed[table], error: null }).then(f),
      };
      return q;
    },
  };
  return { client: client as unknown as WydolniClient, filters };
}

describe("listStrengthAthletes (#2084)", () => {
  it("zwraca aktywnych podopiecznych z imieniem i prawem do edycji planu, posortowanych po imieniu", async () => {
    const { client, filters } = fakeClient({
      coach_links: [
        { id: "l1", athlete_id: "a1", permissions: ["strength_read"], direction: "coach_invites_athlete", invited_email: "zofia@example.test" },
        { id: "l2", athlete_id: "a2", permissions: ["strength_read", "strength_write"], direction: "athlete_invites_coach", invited_email: "coach@example.test" },
      ],
      linked_profiles: [{ id: "a1", display_name: "Zofia" }, { id: "a2", display_name: "Adam" }],
    });
    const res = await listStrengthAthletes(client, "coach-1");
    expect(res).toEqual({
      ok: true,
      data: [
        { linkId: "l2", athleteId: "a2", displayName: "Adam", email: "", canEditPlan: true },
        { linkId: "l1", athleteId: "a1", displayName: "Zofia", email: "zofia@example.test", canEditPlan: false },
      ],
    });
    expect(filters).toContainEqual(["coach_links", "coach_id", "coach-1"]);
    expect(filters).toContainEqual(["coach_links", "status", "active"]);
    expect(filters).toContainEqual(["coach_links", "permissions", ["strength_read", "strength_write"]]);
  });

  it("brak linków to pusta lista, bez pytania o profile", async () => {
    const { client, filters } = fakeClient({ coach_links: [], linked_profiles: [] });
    expect(await listStrengthAthletes(client, "c")).toEqual({ ok: true, data: [] });
    expect(filters.some(([t]) => t === "linked_profiles")).toBe(false);
  });

  it("brak imienia w profilu daje pusty tekst, odmowa RLS — wynik no_access", async () => {
    const one = fakeClient({ coach_links: [{ id: "l", athlete_id: "a", permissions: ["strength_write"] }], linked_profiles: [] });
    expect(await listStrengthAthletes(one.client, "c")).toMatchObject({ ok: true, data: [{ displayName: "" }] });
    const denied = fakeClient({ coach_links: [], linked_profiles: [] }, { code: "42501", message: "rls" });
    expect(await listStrengthAthletes(denied.client, "c")).toEqual({ ok: false, reason: "no_access" });
  });
});

describe("coachDisplayName (#2408)", () => {
  it("returns only the trimmed display name of the coach and asks the linked-profiles view for that one id", async () => {
    const { client, filters } = fakeClient({ coach_links: [], linked_profiles: [{ id: "c1", display_name: "  Anna " }] });
    expect(await coachDisplayName(client, "c1")).toBe("Anna");
    expect(filters).toEqual([["linked_profiles", "id", "c1"]]);
  });

  it("is null when the name is blank, the link is gone (no row) or the read fails", async () => {
    expect(await coachDisplayName(fakeClient({ coach_links: [], linked_profiles: [{ id: "c1", display_name: "  " }] }).client, "c1")).toBeNull();
    expect(await coachDisplayName(fakeClient({ coach_links: [], linked_profiles: [] }).client, "c1")).toBeNull();
    expect(await coachDisplayName(fakeClient({ coach_links: [], linked_profiles: [] }, { code: "42501", message: "rls" }).client, "c1")).toBeNull();
  });
});
