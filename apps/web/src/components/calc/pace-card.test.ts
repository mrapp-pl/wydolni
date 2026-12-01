import { describe, expect, it } from "vitest";
import { paceCard } from "./pace-card";

const q = (s: string) => new URLSearchParams(s);

describe("paceCard", () => {
  it("tempo z dystansu i czasu (10 km w 50:00 = 5:00 min/km)", () => {
    const c = paceCard(q("solveFor=pace&distance=10k&time=50:00"));
    expect(c?.hero).toBe("5:00 min/km");
    expect(c?.basis).toBe("10 km | 50:00 | 5:00 min/km");
  });
  it("czas z dystansu i tempa", () => {
    expect(paceCard(q("solveFor=time&distance=10k&pace=5:00"))?.hero).toBe("50:00");
  });
  it("dystans z czasu i tempa, w milach", () => {
    const c = paceCard(q("solveFor=distance&unit=mi&time=50:00&pace=8:00"));
    expect(c?.hero).toBe("6,25 mi");
    expect(c?.basis).toContain("min/mi");
  });
  it("brak danych lub zły czas → null; bez „:60”", () => {
    expect(paceCard(q("solveFor=pace&distance=10k"))).toBeNull();
    expect(paceCard(q("solveFor=pace&distance=10k&time=abc"))).toBeNull();
    expect(paceCard(q("solveFor=pace&distance=10k&time=50:00"))?.basis).not.toContain(":60");
  });
});
