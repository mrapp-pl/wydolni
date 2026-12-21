import { describe, expect, it } from "vitest";
import type { StrengthPrescription } from "./strength";
import { buildBlock, insertBlock, parseBlock, removeBlock, uniqueBlockName } from "./strength-blocks";

function rx(over: Partial<StrengthPrescription> & Pick<StrengthPrescription, "id" | "position">): StrengthPrescription {
  return {
    sessionId: "s1", exercise: "Ćwiczenie", catalogKey: null, repsText: "", sets: null, rir: "", tempo: "", restText: "",
    loadText: "", coachComment: "", videoUrl: "", optional: false, ...over,
  };
}

const rows = [
  rx({ id: "a", position: 2, exercise: "Hip thrust", repsText: "8+8", sets: 3, rir: "rir2", tempo: "2011", restText: "(30s)150s", loadText: "2x8kg", coachComment: "+1 powt.", videoUrl: "https://youtu.be/x" }),
  rx({ id: "b", position: 1, exercise: "Pallof press", repsText: "20m+20m", sets: 2, rir: "", tempo: "-", restText: "180s", loadText: "", optional: true }),
  rx({ id: "c", position: 3, exercise: "  ", repsText: "6" }),
];

let n = 0;
const newId = () => `new${++n}`;

describe("buildBlock", () => {
  it("keeps session order and the raw notation untouched, drops rows without a name", () => {
    const res = buildBlock("Skipy zestaw 3", rows, [], () => "blk1");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.block.id).toBe("blk1");
    expect(res.block.rows.map((r) => r.exercise)).toEqual(["Pallof press", "Hip thrust"]);
    expect(res.block.rows[1]).toMatchObject({ repsText: "8+8", rir: "rir2", tempo: "2011", restText: "(30s)150s", loadText: "2x8kg", sets: 3 });
    expect(res.block.rows[0]).toMatchObject({ repsText: "20m+20m", tempo: "-", optional: true });
    expect(res.block.rows[0]).not.toHaveProperty("id");
    expect(res.block.rows[0]).not.toHaveProperty("sessionId");
  });

  it("refuses an empty selection and a blank name", () => {
    expect(buildBlock("X", [], [], newId)).toEqual({ ok: false, error: "no_rows" });
    expect(buildBlock("X", [rows[2]!], [], newId)).toEqual({ ok: false, error: "no_rows" });
    expect(buildBlock("   ", rows, [], newId)).toEqual({ ok: false, error: "empty_name" });
  });

  it("numbers a duplicate name", () => {
    const first = buildBlock("Rozciąganie zestaw 2", rows, [], newId);
    if (!first.ok) throw new Error("expected ok");
    const second = buildBlock(" rozciąganie  zestaw 2 ", rows, [first.block], newId);
    expect(second.ok && second.block.name).toBe("rozciąganie zestaw 2 (2)");
  });
});

describe("uniqueBlockName", () => {
  it("skips taken numbers", () => {
    expect(uniqueBlockName("A", [{ name: "A" }, { name: "A (2)" }])).toBe("A (3)");
    expect(uniqueBlockName("B", [{ name: "A" }])).toBe("B");
    expect(uniqueBlockName(" ", [])).toBe("");
  });
});

describe("parseBlock", () => {
  const good = { id: "b1", name: " Skipy ", rows: [{ exercise: "Skip A", catalogKey: null, repsText: "20m+20m", sets: 2, rir: "", tempo: "", restText: "(10s)120s", loadText: "", coachComment: "", videoUrl: "", optional: false }] };

  it("accepts a valid block and returns a clean copy", () => {
    const res = parseBlock({ ...good, extra: 1 });
    expect(res.ok && res.block).toEqual({ ...good, name: "Skipy" });
  });

  it("reports every problem", () => {
    expect(parseBlock(null).ok).toBe(false);
    const empty = parseBlock({ id: "b", name: "x", rows: [] });
    expect(empty).toEqual({ ok: false, errors: ["rows: at least one row"] });
    const bad = parseBlock({ id: "", name: "", rows: [{ exercise: "", sets: 1.5 }] });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors).toEqual(expect.arrayContaining(["id: required text", "name: required text", "rows[0].exercise: required", "rows[0].sets: whole number or null"]));
  });
});

describe("insertBlock", () => {
  const block = { rows: [
    { exercise: "Skip A", catalogKey: null, repsText: "20m+20m", sets: 2, rir: "", tempo: "", restText: "(10s)120s", loadText: "", coachComment: "", videoUrl: "", optional: false },
    { exercise: "Skip B", catalogKey: null, repsText: "8+8", sets: 3, rir: "rir1", tempo: "2011", restText: "(30s)150s", loadText: "30kg", coachComment: "", videoUrl: "", optional: true },
  ] };
  const current = [{ id: "x", position: 1 }, { id: "y", position: 2 }, { id: "z", position: 3 }];

  it("inserts in the middle with fresh ids and shifts the later rows", () => {
    n = 0;
    const out = insertBlock(block, "s2", current, 1, newId);
    expect(out.inserted.map((r) => [r.id, r.sessionId, r.position, r.exercise])).toEqual([["new1", "s2", 2, "Skip A"], ["new2", "s2", 3, "Skip B"]]);
    expect(out.inserted[1]).toMatchObject({ repsText: "8+8", rir: "rir1", tempo: "2011", restText: "(30s)150s", loadText: "30kg", optional: true });
    expect(out.moved).toEqual([{ id: "y", position: 4 }, { id: "z", position: 5 }]);
  });

  it("appends without moving anything, also for an index past the end", () => {
    const out = insertBlock(block, "s2", current, 99, newId);
    expect(out.inserted.map((r) => r.position)).toEqual([4, 5]);
    expect(out.moved).toEqual([]);
  });

  it("puts the block first and handles an empty session and odd indexes", () => {
    expect(insertBlock(block, "s2", current, -3, newId).inserted.map((r) => r.position)).toEqual([1, 2]);
    expect(insertBlock(block, "s2", current, 0, newId).moved.map((m) => m.position)).toEqual([3, 4, 5]);
    expect(insertBlock(block, "s2", [], 0, newId).inserted.map((r) => r.position)).toEqual([1, 2]);
    expect(insertBlock(block, "s2", current, Number.NaN, newId).inserted[0]!.position).toBe(4);
  });

  it("an empty block changes nothing", () => {
    expect(insertBlock({ rows: [] }, "s2", current, 1, newId)).toEqual({ inserted: [], moved: [] });
  });

  it("round trip: saved rows come back identical in another session", () => {
    const built = buildBlock("Zestaw", rows, [], () => "b");
    if (!built.ok) throw new Error("expected ok");
    const out = insertBlock(built.block, "week5", [], 0, newId);
    const strip = ({ id: _i, sessionId: _s, position: _p, ...rest }: StrengthPrescription) => rest;
    expect(out.inserted.map(strip)).toEqual([rows[1], rows[0]].map((r) => strip(r!)));
  });
});

describe("removeBlock", () => {
  it("removes by id", () => {
    expect(removeBlock([{ id: "a" }, { id: "b" }], "a")).toEqual([{ id: "b" }]);
    expect(removeBlock([{ id: "a" }], "zz")).toEqual([{ id: "a" }]);
  });
});
