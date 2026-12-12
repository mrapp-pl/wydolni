import { describe, expect, it } from "vitest";
import { cellAddress, parseCoachSheet } from "./strength-import";

const H = ["Ćwiczenie", "Powt.", "Serie", "RIR", "Tempo", "Przerwa", "Ciężar", "Komentarz"];

// Two weeks side by side (8 columns each), session A under "Trening A", session B further down.
function sheet(): string[][] {
  const g: string[][] = [];
  const set = (r: number, c: number, v: string) => {
    (g[r] ??= [])[c] = v;
  };
  set(0, 0, "Tydzień 1");
  set(0, 8, "Tydzień 2");
  set(1, 0, "Trening A");
  set(1, 8, "Trening A");
  H.forEach((h, i) => {
    set(2, i, h);
    set(2, 8 + i, h);
  });
  [
    ["leg press jednonóż", "8+8", "3", "rir2", "2011", "(30s)150s", "30kg", "https://example.com/v"],
    ["hip thrust", "12", "2", "", "-", "180s", "", "opcjonalnie jeśli starczy czasu"],
    ["spacer farmera", "20m+20m", "2", "rir1", "", "", "2x8kg", ""],
  ].forEach((row, i) => row.forEach((v, c) => set(3 + i, c, v)));
  [["pallof press", "12+12", "3", "rir3", "1120", "(10s)120s", "", ""]].forEach((row, i) => row.forEach((v, c) => set(3 + i, 8 + c, v)));
  set(8, 0, "Trening B");
  H.forEach((h, i) => set(9, i, h));
  set(10, 0, "deska");
  set(10, 1, "80\"");
  set(10, 2, "x");
  return g.map((row) => Array.from({ length: 16 }, (_, c) => row[c] ?? ""));
}

describe("cellAddress", () => {
  it("builds A1 addresses", () => {
    expect(cellAddress(0, 0)).toBe("A1");
    expect(cellAddress(11, 3)).toBe("D12");
    expect(cellAddress(0, 26)).toBe("AA1");
  });
});

describe("parseCoachSheet", () => {
  const draft = parseCoachSheet(sheet(), new Map([["G4", "zrobiłem na maszynie, 40 kg"], ["A5", "ok"]]));

  it("finds week blocks and sessions in order", () => {
    expect(draft.sessions.map((s) => `${s.week}${s.label}:${s.exercises.length}`)).toEqual(["1A:3", "1B:1", "2A:1"]);
    expect(draft.weeks).toBe(2);
    expect(draft.exerciseCount).toBe(5);
  });

  it("keeps notation as typed and parses sets", () => {
    const first = draft.sessions[0]!.exercises[0]!;
    expect(first).toMatchObject({ exercise: "leg press jednonóż", repsText: "8+8", sets: 3, rir: "rir2", tempo: "2011", restText: "(30s)150s", loadText: "30kg" });
    expect(first.videoUrl).toBe("https://example.com/v");
    expect(first.invalid).toEqual([]);
  });

  it("takes cell comments as athlete notes", () => {
    expect(draft.sessions[0]!.exercises[0]!.athleteNote).toBe("zrobiłem na maszynie, 40 kg");
    expect(draft.sessions[0]!.exercises[1]!.athleteNote).toBe("ok");
  });

  it("reports unreadable notation without changing it", () => {
    const bad = draft.sessions.find((s) => s.label === "B")!.exercises[0]!;
    expect(bad.invalid).toContain("sets");
    expect(bad.repsText).toBe('80"');
    expect(draft.issues.some((i) => i.kind === "bad_notation" && i.where === "A11")).toBe(true);
  });

  it("reports an empty sheet", () => {
    expect(parseCoachSheet([["a", "b"]]).issues).toEqual([{ where: "sheet", kind: "no_blocks" }]);
  });

  it("works without a load column", () => {
    const g = [["Tydzień 3"], ["Trening A"], ["Ćwiczenie", "Powt.", "Serie"], ["przysiad", "6", "3"]];
    const d = parseCoachSheet(g);
    expect(d.sessions).toHaveLength(1);
    expect(d.sessions[0]).toMatchObject({ week: 3, label: "A" });
    expect(d.sessions[0]!.exercises[0]!.loadText).toBe("");
  });

  it("reads headers written with a count word („ilość powtórzeń”, „ilość serii”)", () => {
    const g = [
      ["Tydzień 1"],
      ["Trening A"],
      ["Ćwiczenie", "ilość powtórzeń", "ilość serii", "intensywność", "tempo", "przerwa", "ciężar", "komentarz"],
      ["SL leg press", "8+8", "3", "rir2", "-", "180s", "", "spróbuj 35kg"],
    ];
    const d = parseCoachSheet(g);
    expect(d.issues).toEqual([]);
    expect(d.sessions).toHaveLength(1);
    expect(d.sessions[0]!.exercises[0]).toMatchObject({ repsText: "8+8", sets: 3, coachComment: "spróbuj 35kg" });
  });

  it("does not count a stacked session label row as an exercise", () => {
    const grid = [
      ["Tydzień 1"],
      ["Trening A"],
      H,
      ["hip thrust", "8", "3", "rir2"],
      ["pallof press", "10", "2"],
      ["Trening B"],
      H,
      ["przysiad", "6", "3", "rir1"],
    ];
    const draft = parseCoachSheet(grid);
    expect(draft.sessions.map((x) => [x.label, x.exercises.length])).toEqual([["A", 2], ["B", 1]]);
  });
});
