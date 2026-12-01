import { describe, expect, it } from "vitest";
import { userDrivenChanges, type ChangelogEntry } from "./changelog";

const entry = (over: Partial<ChangelogEntry> = {}): ChangelogEntry => ({
  id: "wpis-1",
  date: "2026-11-30",
  title: "Tytuł",
  summary: "Skutek.",
  points: ["Punkt"],
  fromUsers: false,
  ...over,
});

// Przegląd #1085: userDrivenChanges — puste wejście, limity, remisy, brak mutacji.
describe("userDrivenChanges (przegląd #1085)", () => {
  it("pusta lista i brak wpisów od użytkowników → []", () => {
    expect(userDrivenChanges([])).toEqual([]);
    expect(userDrivenChanges([entry({ fromUsers: false })])).toEqual([]);
  });
  it("domyślny limit 10", () => {
    const many = Array.from({ length: 15 }, (_, i) => entry({ id: `e${i}`, date: `2026-11-${String(i + 1).padStart(2, "0")}`, fromUsers: true }));
    const r = userDrivenChanges(many);
    expect(r).toHaveLength(10);
    expect(r[0]!.id).toBe("e14");
  });
  it("limit większy niż liczba wpisów zwraca wszystkie", () => {
    expect(userDrivenChanges([entry({ fromUsers: true })], 100)).toHaveLength(1);
  });
  it("ujemny limit → [] (nie slice(0, -n))", () => {
    const list = [entry({ id: "a", fromUsers: true }), entry({ id: "b", fromUsers: true, date: "2026-11-01" })];
    expect(userDrivenChanges(list, -1)).toEqual([]);
  });
  it("ta sama data: kolejność z wejścia (stabilnie)", () => {
    const list = [entry({ id: "x", fromUsers: true }), entry({ id: "y", fromUsers: true }), entry({ id: "z", fromUsers: true })];
    expect(userDrivenChanges(list).map((e) => e.id)).toEqual(["x", "y", "z"]);
  });
  it("zwraca te same obiekty i nie sortuje wejścia w miejscu", () => {
    const a = entry({ id: "a", date: "2026-01-01", fromUsers: true });
    const b = entry({ id: "b", date: "2026-02-01", fromUsers: true });
    const input = [a, b];
    const r = userDrivenChanges(input);
    expect(r[0]).toBe(b);
    expect(input).toEqual([a, b]);
  });
  it("limit ułamkowy nie rzuca wyjątku", () => {
    expect(() => userDrivenChanges([entry({ fromUsers: true })], 1.5)).not.toThrow();
  });
});
