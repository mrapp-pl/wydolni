import { describe, expect, it } from "vitest";
import { trendChartFullLabel, trendChartLabel, trendChartRows } from "./chart-label";

const f = (v: number) => `${v} kg`;

describe("trendChartLabel", () => {
  it("podaje początek, koniec, minimum, maksimum i liczbę pomiarów (luki pomijane)", () => {
    expect(trendChartLabel("Waga", [null, 80, 82, null, 79, 81, null], f)).toBe(
      "Waga: od 80 kg do 81 kg, najmniej 79 kg, najwięcej 82 kg, pomiarów: 4",
    );
  });
  it("bez pomiarów zwraca sam tytuł", () => {
    expect(trendChartLabel("Waga", [null, null], f)).toBe("Waga");
  });
});

describe("trendChartFullLabel", () => {
  it("dopisuje zakres drugiej serii i pomija serię bez pomiarów", () => {
    const label = trendChartFullLabel(
      "Forma",
      [
        { label: "Kondycja", values: [10, 12] },
        { label: "Zmęczenie", values: [null, 20, 15, null] },
        { label: "Puste", values: [null] },
      ],
      (v) => String(v),
    );
    expect(label).toBe("Forma: od 10 do 12, najmniej 10, najwięcej 12, pomiarów: 2. Zmęczenie: od 20 do 15, najmniej 15, najwięcej 20");
  });
  it("jedna seria = to samo co trendChartLabel", () => {
    expect(trendChartFullLabel("Waga", [{ label: "Waga", values: [80, 81] }], f)).toBe(trendChartLabel("Waga", [80, 81], f));
  });
});

describe("trendChartRows", () => {
  const dl = (d: string) => d.slice(5);
  it("jeden wiersz na dzień z wartością, wszystkie serie w wierszu, puste dni pomijane", () => {
    const rows = trendChartRows(
      ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"],
      [
        { label: "Waga", values: [80, null, null, 81] },
        { label: "Średnia", values: [null, null, 80.5, 80.7] },
      ],
      f,
      dl,
    );
    expect(rows).toEqual(["12-01: Waga 80 kg", "12-03: Średnia 80.5 kg", "12-04: Waga 81 kg; Średnia 80.7 kg"]);
  });
  it("liczba wierszy = liczba dni z co najmniej jedną wartością", () => {
    expect(trendChartRows(["a", "b"], [{ label: "X", values: [null, null] }], f, dl)).toEqual([]);
  });
  it("krótki opis serii głównej mieści się w ok. 120 znakach", () => {
    expect(trendChartLabel("Waga", [80.5, 81.25, 79.75], (v) => `${v} kg`).length).toBeLessThanOrEqual(120);
  });
});
