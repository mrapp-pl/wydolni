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
  const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
  it("one row per day with a value; empty days are skipped", () => {
    const rows = trendChartRows(
      days,
      [
        { label: "Waga", values: [80, null, 81, null] },
        { label: "Trend", values: [80, null, null, null] },
      ],
      f,
      (d) => d.slice(8),
    );
    expect(rows).toEqual(["01: Waga 80 kg; Trend 80 kg", "03: Waga 81 kg"]);
  });
  it("counts exactly the non-null values of a single series", () => {
    const values = [1, null, 3, 4];
    expect(trendChartRows(days, [{ label: "A", values }], f, (d) => d)).toHaveLength(3);
  });
});
