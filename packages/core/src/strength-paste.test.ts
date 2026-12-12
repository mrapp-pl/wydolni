import { describe, expect, it } from "vitest";
import { invalidFields, parsePastedRows, safeVideoUrl, setsToNumber, splitClipboard } from "./strength-paste";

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
