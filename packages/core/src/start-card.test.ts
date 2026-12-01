import { describe, expect, it } from "vitest";
import { DEFAULT_FUEL_PRODUCTS } from "./fueling";
import { START_CARD_DISCLAIMER, startCard } from "./start-card";
import { formatDuration, formatPace } from "./time";

const gelIds = DEFAULT_FUEL_PRODUCTS.filter((p) => p.kind === "gel").map((p) => p.id);

describe("startCard", () => {
  it("półmaraton: punkty co 5 km + meta, suma odcinków = cel", () => {
    const card = startCard({ distanceKm: 21.0975, targetS: 6000, products: DEFAULT_FUEL_PRODUCTS })!;
    expect(card.rows.map((r) => r.km)).toEqual([5, 10, 15, 20, 21.0975]);
    expect(card.rows.at(-1)!.isFinish).toBe(true);
    expect(card.rows.at(-1)!.cumulativeS).toBe(6000);
    const sum = card.rows.reduce((s, r) => s + r.paceSecPerKm * r.segmentKm, 0);
    expect(sum).toBeCloseTo(6000, 6);
    expect(card.rows[0]!.paceSecPerKm).toBeCloseTo(6000 / 21.0975, 6);
  });

  it("maraton: 8 punktów, ostatni odcinek krótszy niż 5 km", () => {
    const card = startCard({ distanceKm: 42.195, targetS: 3 * 3600 + 30 * 60, products: DEFAULT_FUEL_PRODUCTS })!;
    expect(card.rows).toHaveLength(9);
    expect(card.rows.at(-2)!.km).toBe(40);
    expect(card.rows.at(-1)!.segmentKm).toBeCloseTo(2.195, 6);
    expect(card.rows.at(-1)!.cumulativeS).toBe(12600);
  });

  it("dystans dzielący się przez 5 nie dubluje mety", () => {
    const card = startCard({ distanceKm: 10, targetS: 3000, products: DEFAULT_FUEL_PRODUCTS })!;
    expect(card.rows.map((r) => r.km)).toEqual([5, 10]);
  });

  it("czasy i tempa przez helpery nigdy nie dają „:60”", () => {
    for (const [d, t] of [[21.0975, 5999.6], [42.195, 12599.7], [5, 1199.5], [10, 2999.5]] as const) {
      const card = startCard({ distanceKm: d, targetS: t, products: DEFAULT_FUEL_PRODUCTS })!;
      for (const r of card.rows) {
        expect(formatDuration(r.cumulativeS)).not.toMatch(/:60/);
        expect(formatPace(r.paceSecPerKm)).not.toMatch(/:60/);
      }
    }
  });

  it("żele trafiają do odcinków; każdy żel dokładnie raz", () => {
    const card = startCard({
      distanceKm: 42.195,
      targetS: 3 * 3600 + 30 * 60,
      products: DEFAULT_FUEL_PRODUCTS,
      fuel: { productIds: gelIds.slice(0, 1) },
    })!;
    const total = card.rows.reduce((s, r) => s + r.intakes.length, 0);
    expect(total).toBe(card.fuel!.intakes.length);
    expect(total).toBeGreaterThan(0);
    for (const r of card.rows) for (const it of r.intakes) expect(it.km).toBeLessThanOrEqual(r.km + 1e-6);
  });

  it("bez wyboru fuelingu: brak planu żeli; plan dnia tylko z godziną startu", () => {
    const a = startCard({ distanceKm: 21.0975, targetS: 6000, products: DEFAULT_FUEL_PRODUCTS })!;
    expect(a.fuel).toBeNull();
    expect(a.day).toBeNull();
    expect(a.rows.every((r) => r.intakes.length === 0)).toBe(true);
    const b = startCard({ distanceKm: 21.0975, targetS: 6000, products: DEFAULT_FUEL_PRODUCTS, startTime: "09:00" })!;
    expect(b.day?.some((i) => i.kind === "start")).toBe(true);
  });

  it("niepoprawne dane → null; zastrzeżenie „orientacyjnie” zawsze obecne", () => {
    expect(startCard({ distanceKm: 0, targetS: 6000, products: [] })).toBeNull();
    expect(startCard({ distanceKm: 10, targetS: 0, products: [] })).toBeNull();
    expect(startCard({ distanceKm: 10, targetS: 3000, products: [] })!.disclaimer).toBe(START_CARD_DISCLAIMER);
    expect(START_CARD_DISCLAIMER).toContain("Orientacyjnie");
  });
});
