import { describe, expect, it } from "vitest";
import { predictionTable, raceDistanceKm } from "@wydolni/core/calculators";
import { formatTimeRange } from "@wydolni/core/calculators";
import { predictCard } from "./predict-card";

const q = (s: string) => new URLSearchParams(s);

describe("predictCard", () => {
  it("daje 3 dystanse bez bazowego, czasy z core", () => {
    const c = predictCard(q("distance=10k&time=50:00"));
    expect(c?.basis).toBe("z wyniku 50:00 na 10 km");
    expect(c?.rows.map((r) => r.label)).toEqual(["5 km", "Polmaraton", "Maraton"]);
    const hm = predictionTable(3000, 10, [raceDistanceKm("hm")])[0]!.prediction.range;
    expect(c?.rows[1]?.range).toBe(formatTimeRange(hm.fast, hm.slow));
    for (const r of c!.rows) expect(r.range).not.toContain(":60");
  });
  it("wlasny dystans w milach przelicza na km", () => {
    expect(predictCard(q("unit=mi&distance=custom&distanceCustom=6.2&time=50:00"))?.basis).toBe("z wyniku 50:00 na 10,0 km");
  });
  it("brak czasu, zly czas, dystans poza zakresem → null", () => {
    expect(predictCard(q("distance=10k"))).toBeNull();
    expect(predictCard(q("distance=10k&time=abc"))).toBeNull();
    expect(predictCard(q("distance=custom&distanceCustom=0.2&time=4:00"))).toBeNull();
  });
});
