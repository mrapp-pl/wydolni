import { describe, expect, it } from "vitest";
import { gridTarget, invalidFields, moveId, parsePastedRows, safeVideoUrl, setsToNumber, splitClipboard } from "./strength-paste";

describe("splitClipboard", () => {
  it("splits tabs and lines, CRLF included", () => {
    expect(splitClipboard("a\tb\r\nc\td")).toEqual([["a", "b"], ["c", "d"]]);
  });
  it("keeps quoted cells with line breaks and quotes", () => {
    expect(splitClipboard('x\t"line 1\nline ""2"""\ty')).toEqual([["x", 'line 1\nline "2"', "y"]]);
  });
});

describe("parsePastedRows", () => {
  it("maps columns in grid order and keeps notation as typed", () => {
    const rows = parsePastedRows("leg press jednonóż\t8+8\t3\trir2\t2011\t(30s)150s\t30kg\tprogresja +2 kg\thttps://youtu.be/x");
    expect(rows).toEqual([
      { exercise: "leg press jednonóż", repsText: "8+8", sets: "3", rir: "rir2", tempo: "2011", restText: "(30s)150s", loadText: "30kg", coachComment: "progresja +2 kg", videoUrl: "https://youtu.be/x" },
    ]);
  });
  it("drops a header row and empty lines, pads missing cells", () => {
    const rows = parsePastedRows("Ćwiczenie\tPowtórzenia\n\nhip thrust\t12\t3\n\t\t\n");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ exercise: "hip thrust", repsText: "12", sets: "3", rir: "", videoUrl: "" });
  });
  it("returns nothing for blank text", () => {
    expect(parsePastedRows("  \n \n")).toEqual([]);
  });
});

describe("invalidFields", () => {
  const ok = { repsText: "20m+20m", sets: "2", rir: "rir1", tempo: "2011", restText: "(10s)120s", loadText: "2x8kg" };
  it("accepts the notation from the coach spreadsheet", () => {
    expect(invalidFields(ok)).toEqual([]);
    expect(invalidFields({ repsText: "", sets: "", rir: "", tempo: "-", restText: "", loadText: "" })).toEqual([]);
  });
  it("lists unreadable fields without changing anything", () => {
    expect(invalidFields({ ...ok, repsText: "kilka", tempo: "abc" })).toEqual(["repsText", "tempo"]);
  });
});

describe("setsToNumber / safeVideoUrl", () => {
  it("reads plain set counts only", () => {
    expect(setsToNumber("3")).toBe(3);
    expect(setsToNumber("")).toBeNull();
    expect(setsToNumber("trzy")).toBeNull();
  });
  it("allows only http(s) links", () => {
    expect(safeVideoUrl("https://youtu.be/abc")).toBe("https://youtu.be/abc");
    expect(safeVideoUrl("javascript:alert(1)")).toBeNull();
    expect(safeVideoUrl("")).toBeNull();
  });
});

describe("moveId", () => {
  it("moves an id by one place and keeps the rest in order", () => {
    expect(moveId(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(moveId(["a", "b", "c"], "a", 1)).toEqual(["b", "a", "c"]);
    expect(moveId(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
  });
  it("returns the same list at the edges, for unknown ids and for zero", () => {
    const ids = ["a", "b"];
    expect(moveId(ids, "a", -1)).toBe(ids);
    expect(moveId(ids, "b", 1)).toBe(ids);
    expect(moveId(ids, "x", 1)).toBe(ids);
    expect(moveId(ids, "a", 0)).toBe(ids);
  });
});

describe("gridTarget", () => {
  it("moves like a spreadsheet and stops at the top and bottom", () => {
    expect(gridTarget("Enter", { row: 0, col: 2 }, 3)).toEqual({ row: 1, col: 2 });
    expect(gridTarget("ShiftEnter", { row: 1, col: 2 }, 3)).toEqual({ row: 0, col: 2 });
    expect(gridTarget("ArrowUp", { row: 0, col: 2 }, 3)).toBeNull();
    expect(gridTarget("ArrowDown", { row: 2, col: 2 }, 3)).toBeNull();
  });
  it("moves sideways and wraps to the neighbouring row at the ends", () => {
    expect(gridTarget("ArrowRight", { row: 0, col: 0 }, 2)).toEqual({ row: 0, col: 1 });
    expect(gridTarget("ArrowRight", { row: 0, col: 8 }, 2)).toEqual({ row: 1, col: 0 });
    expect(gridTarget("ArrowLeft", { row: 1, col: 0 }, 2)).toEqual({ row: 0, col: 8 });
    expect(gridTarget("ArrowLeft", { row: 0, col: 0 }, 2)).toBeNull();
    expect(gridTarget("ArrowRight", { row: 1, col: 8 }, 2)).toBeNull();
    expect(gridTarget("ArrowRight", { row: 0, col: 8 }, 2, false)).toBeNull();
  });
});
