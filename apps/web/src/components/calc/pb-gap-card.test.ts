import { describe, expect, it } from "vitest";
import { pbGapCard } from "./pb-gap-card";

const q = (s: string) => new URLSearchParams(s);

describe("pbGapCard", () => {
  it("liczy roznice i tempo docelowe z core", () => {
    const c = pbGapCard(q("distance=10k&current=50:00&target=47:30"));
    expect(c).toEqual({ diff: "2:30", basis: "z 50:00 do 47:30 na 10 km", pace: "4:45 min/km" });
  });
  it("wlasny dystans w milach przelicza na km", () => {
    expect(pbGapCard(q("unit=mi&distance=custom&distanceCustom=6.2&current=50:00&target=47:30"))?.basis).toBe(
      "z 50:00 do 47:30 na 10,0 km",
    );
  });
  it("brak czasu, zly czas, cel nie szybszy, zly dystans → null", () => {
    expect(pbGapCard(q("distance=10k&current=50:00"))).toBeNull();
    expect(pbGapCard(q("distance=10k&current=abc&target=47:30"))).toBeNull();
    expect(pbGapCard(q("distance=10k&current=50:00&target=50:00"))).toBeNull();
    expect(pbGapCard(q("distance=10k&current=50:00&target=55:00"))).toBeNull();
    expect(pbGapCard(q("distance=custom&distanceCustom=0&current=50:00&target=47:30"))).toBeNull();
  });
});
