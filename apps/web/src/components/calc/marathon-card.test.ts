import { describe, expect, it } from "vitest";
import { marathonCard } from "./marathon-card";

const q = (s: string) => new URLSearchParams(s);

describe("marathonCard", () => {
  it("liczy przedzial maratonu z wyniku na 10 km (czas z core)", () => {
    const c = marathonCard(q("distance=10k&time=50:00"));
    expect(c?.basis).toBe("z wyniku 50:00 na 10 km");
    expect(c?.range).toMatch(/^\d:\d{2}:\d{2}(–\d:\d{2}:\d{2})?$/);
    expect(c?.range).not.toContain(":60");
  });
  it("wlasny dystans w milach przelicza na km", () => {
    expect(marathonCard(q("unit=mi&distance=custom&distanceCustom=6.2&time=50:00"))?.basis).toBe("z wyniku 50:00 na 10,0 km");
  });
  it("brak czasu, zly czas, maraton jako baza, dystans poza zakresem → null", () => {
    expect(marathonCard(q("distance=10k"))).toBeNull();
    expect(marathonCard(q("distance=10k&time=abc"))).toBeNull();
    expect(marathonCard(q("distance=marathon&time=3:30:00"))).toBeNull();
    expect(marathonCard(q("distance=custom&distanceCustom=1&time=4:00"))).toBeNull();
  });
});
