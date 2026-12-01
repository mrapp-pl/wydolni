import { describe, expect, it } from "vitest";
import { formatPaceRange } from "@wydolni/core/calculators";
import { trainingPaces } from "@wydolni/core/paces";
import { trainingPacesCard } from "./training-paces-card";

const q = (s: string) => new URLSearchParams(s);

describe("trainingPacesCard", () => {
  it("10 km w 50:00 → tempo 5:00 min/km i strefy z core", () => {
    const c = trainingPacesCard(q("source=race&distance=10k&time=50:00"));
    expect(c?.hero).toBe("5:00 min/km");
    expect(c?.rows.map((r) => r.label)).toEqual(["Easy", "Prog", "Tempo polmaratonu", "Tempo 10 km", "VO2max"]);
    expect(c?.rows[0]?.range).toBe(formatPaceRange(trainingPaces(300).E, "km"));
    for (const r of c!.rows) expect(r.range).not.toContain(":60");
  });
  it("test 30 min liczy z dystansu testu", () => {
    expect(trainingPacesCard(q("source=test30&testKm=6"))?.hero).toBe("5:00 min/km");
  });
  it("brak lub zly wynik → null", () => {
    expect(trainingPacesCard(q("source=race&distance=10k"))).toBeNull();
    expect(trainingPacesCard(q("source=test30&testKm=99"))).toBeNull();
    expect(trainingPacesCard(q("source=race&distance=10k&time=abc"))).toBeNull();
  });
});
