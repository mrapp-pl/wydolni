import { describe, expect, it } from "vitest";
import { trendChartFullLabel, trendChartLabel } from "./chart-label";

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
