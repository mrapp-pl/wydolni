import { describe, expect, it } from "vitest";
import { hasPlanCoach, hasProgramFromCoach } from "./coach-program";
import type { WydolniClient } from "./supabase";

type Row = Record<string, unknown>;

/** Applies the filters the two questions use (eq / neq / contains); `error` = a refusal. */
function client(tables: Record<string, Row[]>, error: { code: string } | null = null): WydolniClient {
  return {
    from(table: string) {
      let rows = tables[table] ?? [];
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => ((rows = rows.filter((r) => r[k] === v)), q),
        neq: (k: string, v: unknown) => ((rows = rows.filter((r) => r[k] !== null && r[k] !== v)), q),
        contains: (k: string, v: unknown[]) => ((rows = rows.filter((r) => v.every((x) => (r[k] as unknown[]).includes(x)))), q),
        limit: async (n: number) => (error ? { data: null, error } : { data: rows.slice(0, n), error: null }),
      };
      return q;
    },
  } as unknown as WydolniClient;
}

describe("hasProgramFromCoach", () => {
  const program = (over: Row) => ({ id: "p", athlete_id: "a", author_id: "c", status: "active", ...over });
  const ask = (...programs: Row[]) => hasProgramFromCoach(client({ strength_programs: programs }), "a");

  it("counts a plan someone else wrote for this athlete", async () => {
    expect(await ask(program({}))).toBe(true);
    expect(await ask(program({ status: "draft" }))).toBe(true);
  });

  it("not the athlete's own, an archived one, another athlete's or a refusal", async () => {
    expect(await ask(program({ author_id: "a" }), program({ status: "archived" }), program({ athlete_id: "b" }), program({ author_id: null }))).toBe(false);
    expect(await hasProgramFromCoach(client({ strength_programs: [program({})] }, { code: "42501" }), "a")).toBe(false);
  });
});

describe("hasPlanCoach", () => {
  const link = (over: Row) => ({ id: "l", athlete_id: "a", coach_id: "c", status: "active", permissions: ["plan_read", "plan_write"], ...over });

  it("needs an active link that lets the coach write the running plan", async () => {
    expect(await hasPlanCoach(client({ coach_links: [link({})] }), "a")).toBe(true);
    expect(await hasPlanCoach(client({ coach_links: [link({ status: "revoked" }), link({ permissions: ["plan_read"] }), link({ athlete_id: "b" })] }), "a")).toBe(false);
    expect(await hasPlanCoach(client({ coach_links: [link({})] }, { code: "42501" }), "a")).toBe(false);
  });
});
