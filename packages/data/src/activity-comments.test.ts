import { describe, expect, it } from "vitest";
import { createActivityCommentsRepo } from "./activity-comments";
import type { WydolniClient } from "./supabase";

type Row = Record<string, unknown>;
type Call = { op: string; filters: [string, string, unknown][]; payload?: unknown };

function fakeClient(rows: Row[], error?: { code: string; message: string }) {
  const calls: Call[] = [];
  let seq = 0;
  const client = {
    from(table: string) {
      expect(table).toBe("comments");
      const call: Call = { op: "select", filters: [] };
      calls.push(call);
      let single = false;
      const q = {
        select: () => q,
        insert: (payload: Row) => { call.op = "insert"; call.payload = payload; return q; },
        delete: () => { call.op = "delete"; return q; },
        eq: (c: string, v: unknown) => { call.filters.push(["eq", c, v]); return q; },
        in: (c: string, v: unknown[]) => { call.filters.push(["in", c, v]); return q; },
        order: () => q,
        single: () => { single = true; return q; },
        then: (f: (v: unknown) => unknown) => {
          if (error) return Promise.resolve({ data: null, error }).then(f);
          if (call.op === "insert") {
            const row = { ...(call.payload as Row), id: `n${++seq}`, created_at: "2026-12-21T08:00:00.000Z", edited_at: null, status: "visible" };
            rows.push(row);
            return Promise.resolve({ data: single ? row : [row], error: null }).then(f);
          }
          const hit = rows.filter((r) => call.filters.every(([op, c, v]) => (op === "eq" ? r[c] === v : (v as unknown[]).includes(r[c]))));
          if (call.op === "delete") {
            for (const r of hit) rows.splice(rows.indexOf(r), 1);
            return Promise.resolve({ data: null, error: null }).then(f);
          }
          return Promise.resolve({ data: hit, error: null }).then(f);
        },
      };
      return q;
    },
  };
  return { client: client as unknown as WydolniClient, calls };
}

const seed = (): Row[] => [
  { id: "c2", author_id: "coach", activity_id: "a1", body: "Zobacz https://youtu.be/x", status: "visible", created_at: "2026-12-20T10:00:00.000Z", edited_at: null },
  { id: "c1", author_id: "me", activity_id: "a1", body: "Ciężko na podbiegu", status: "visible", created_at: "2026-12-20T09:00:00.000Z", edited_at: null },
  { id: "c3", author_id: "coach", activity_id: "a1", body: "ukryty", status: "hidden", created_at: "2026-12-20T11:00:00.000Z", edited_at: null },
  { id: "c4", author_id: "coach", activity_id: "a2", body: "inny trening", status: "visible", created_at: "2026-12-20T12:00:00.000Z", edited_at: null },
];

describe("createActivityCommentsRepo", () => {
  it("lists only visible comments of the activity, oldest first", async () => {
    const { client, calls } = fakeClient(seed());
    const res = await createActivityCommentsRepo(client).list("a1");
    expect(res.ok && res.data.map((c) => c.id)).toEqual(["c1", "c2"]);
    expect(res.ok && res.data[0]).toEqual({ id: "c1", authorId: "me", body: "Ciężko na podbiegu", createdAt: "2026-12-20T09:00:00.000Z", editedAt: null });
    expect(calls[0]?.filters).toEqual([["eq", "activity_id", "a1"], ["eq", "status", "visible"]]);
  });

  it("adds a trimmed comment as the author; empty or too long is refused without a request", async () => {
    const rows = seed();
    const { client, calls } = fakeClient(rows);
    const repo = createActivityCommentsRepo(client);
    const res = await repo.add("a1", "me", "  Dzięki!  ");
    expect(res).toMatchObject({ ok: true, data: { authorId: "me", body: "Dzięki!" } });
    expect(calls[0]?.payload).toEqual({ activity_id: "a1", author_id: "me", body: "Dzięki!" });
    expect(await repo.add("a1", "me", "   ")).toEqual({ ok: false, reason: "failed" });
    expect(await repo.add("a1", "me", "x".repeat(4001))).toEqual({ ok: false, reason: "failed" });
    expect(calls).toHaveLength(1);
  });

  it("removes only one's own comment", async () => {
    const rows = seed();
    const { client, calls } = fakeClient(rows);
    await createActivityCommentsRepo(client).remove("c1", "me");
    expect(calls[0]?.filters).toEqual([["eq", "id", "c1"], ["eq", "author_id", "me"]]);
    expect(rows.some((r) => r.id === "c1")).toBe(false);
  });

  it("groups thread authors and times per activity for unread markers", async () => {
    const { client } = fakeClient(seed());
    const res = await createActivityCommentsRepo(client).threads(["a1", "a2"]);
    expect(res.ok && res.data.get("a1")?.map((c) => c.id).sort()).toEqual(["c1", "c2"]);
    expect(res.ok && res.data.get("a2")).toEqual([{ id: "c4", authorId: "coach", createdAt: "2026-12-20T12:00:00.000Z" }]);
    const none = fakeClient([]);
    expect(await createActivityCommentsRepo(none.client).threads([])).toEqual({ ok: true, data: new Map() });
    expect(none.calls).toHaveLength(0);
  });

  it("a refusal is no_access", async () => {
    const { client } = fakeClient([], { code: "42501", message: "rls" });
    expect(await createActivityCommentsRepo(client).list("a1")).toEqual({ ok: false, reason: "no_access" });
  });
});
