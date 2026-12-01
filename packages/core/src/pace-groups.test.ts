import { describe, expect, it } from "vitest";
import { formatPaceGroupsText, parseResultList, splitIntoPaceGroups, type ResultRow } from "./pace-groups";

describe("parseResultList", () => {
  it("imię; czas, imię TAB czas, imię spacja czas i same czasy", () => {
    const r = parseResultList("Ania; 12:34\nBartek\t14:05\nCzesław 1:02:03\n11:59\n");
    expect(r.errors).toEqual([]);
    expect(r.rows.map((x) => [x.name, x.seconds])).toEqual([
      ["Ania", 754],
      ["Bartek", 845],
      ["Czesław", 3723],
      [null, 719],
    ]);
  });

  it("przecinek i kropka przy ułamku sekundy; CRLF; puste linie pomijane, numery linii zachowane", () => {
    const r = parseResultList("Ola;12:34,5\r\n\r\nPiotr;12:34.5");
    expect(r.rows.map((x) => [x.line, x.seconds])).toEqual([
      [1, 754.5],
      [3, 754.5],
    ]);
  });

  it("błędne wiersze wskazane numerem, reszta czytana", () => {
    const r = parseResultList("Ania; 12:34\nBartek bez czasu\nCzarek; 12:99\nDorota 0:05\nEwa 750\nFranek; 13:00");
    expect(r.rows.map((x) => x.name)).toEqual(["Ania", "Franek"]);
    expect(r.errors.map((e) => [e.line, e.issue])).toEqual([
      [2, "no_time"],
      [3, "bad_time"],
      [4, "out_of_range"],
      [5, "bad_time"],
    ]);
  });

  it("czas 12:99 (sekundy ≥ 60) to błąd, nie 13:39", () => {
    expect(parseResultList("12:99").rows).toEqual([]);
  });

  it("limit wierszy i długość imienia", () => {
    const text = Array.from({ length: 502 }, () => "10:00").join("\n");
    const r = parseResultList(text);
    expect(r.rows).toHaveLength(500);
    expect(r.errors.map((e) => e.issue)).toEqual(["too_many_rows", "too_many_rows"]);
    expect(parseResultList(`${"x".repeat(200)}; 10:00`).rows[0]!.name).toHaveLength(60);
  });
});

const row = (line: number, seconds: number, name: string | null = null): ResultRow => ({ line, name, seconds });

describe("splitIntoPaceGroups", () => {
  const rows = [900, 600, 840, 660, 780, 720, 960].map((s, i) => row(i + 1, s));

  it("równoliczne: od najszybszej, nadwyżka do pierwszych grup", () => {
    const g = splitIntoPaceGroups(rows, { groups: 3 })!;
    expect(g.map((x) => x.label)).toEqual(["A", "B", "C"]);
    expect(g.map((x) => x.members.map((m) => m.seconds))).toEqual([[600, 660, 720], [780, 840], [900, 960]]);
    expect(g[0]).toMatchObject({ fastestS: 600, slowestS: 720, medianS: 660 });
  });

  it("progi: wynik równy progowi trafia do szybszej grupy, puste grupy znikają", () => {
    const g = splitIntoPaceGroups(rows, { groups: 3, mode: { kind: "thresholds", thresholdsS: [660, 700] } })!;
    expect(g.map((x) => x.members.map((m) => m.seconds))).toEqual([[600, 660], [720, 780, 840, 900, 960]]);
    expect(g.map((x) => x.label)).toEqual(["A", "B"]);
  });

  it("tempo grupy z dystansu (przez helpery z core, bez „4:60”)", () => {
    const g = splitIntoPaceGroups([row(1, 899), row(2, 901)], { groups: 2, distanceKm: 3 })!;
    expect(g[0]!.paceLabel).toBe("5:00");
    expect(g[0]!.paceSPerKm).toBeCloseTo(899 / 3, 5);
  });

  it("remisy zachowują kolejność z listy", () => {
    const g = splitIntoPaceGroups([row(1, 700, "x"), row(2, 700, "y"), row(3, 700, "z")], { groups: 2 })!;
    expect(g[0]!.members.map((m) => m.name)).toEqual(["x", "y"]);
  });

  it("mniej osób niż grup: puste grupy pomijane", () => {
    const g = splitIntoPaceGroups([row(1, 700), row(2, 800)], { groups: 5 })!;
    expect(g.map((x) => x.members.length)).toEqual([1, 1]);
  });

  it("zła liczba grup, pusta lista, złe progi, zły dystans → null", () => {
    expect(splitIntoPaceGroups(rows, { groups: 1 })).toBeNull();
    expect(splitIntoPaceGroups(rows, { groups: 6 })).toBeNull();
    expect(splitIntoPaceGroups([], { groups: 3 })).toBeNull();
    expect(splitIntoPaceGroups(rows, { groups: 3, mode: { kind: "thresholds", thresholdsS: [700] } })).toBeNull();
    expect(splitIntoPaceGroups(rows, { groups: 3, mode: { kind: "thresholds", thresholdsS: [700, 700] } })).toBeNull();
    expect(splitIntoPaceGroups(rows, { groups: 3, distanceKm: 0 })).toBeNull();
  });

  it("nie zmienia wejścia", () => {
    const copy = rows.map((r) => ({ ...r }));
    splitIntoPaceGroups(rows, { groups: 2 });
    expect(rows).toEqual(copy);
  });
});

describe("formatPaceGroupsText", () => {
  const labels = { group: (l: string) => `Grupa ${l}`, pace: (p: string) => `${p} min/km`, noName: (n: number) => `wiersz ${n}` };
  const rows = parseResultList("Ania; 12:00\nBartek 13:30\n14:00\nDawid 1:05:00").rows;

  it("grupy rozdzielone pustą linią, nagłówek z tempem, „imię — czas”", () => {
    const groups = splitIntoPaceGroups(rows, { groups: 2, distanceKm: 3 })!;
    expect(formatPaceGroupsText(groups, labels)).toBe(
      ["Grupa A (4:15 min/km)", "Ania — 12:00", "Bartek — 13:30", "", "Grupa B (13:10 min/km)", "wiersz 3 — 14:00", "Dawid — 1:05:00"].join("\n"),
    );
  });

  it("bez dystansu nagłówek nie ma tempa; pusta lista → pusty tekst", () => {
    const groups = splitIntoPaceGroups(rows, { groups: 2 })!;
    expect(formatPaceGroupsText(groups, labels).split("\n")[0]).toBe("Grupa A");
    expect(formatPaceGroupsText([], labels)).toBe("");
  });
});
