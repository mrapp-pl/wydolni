import { describe, expect, it } from "vitest";
import { countdownText, DISTANCE_CHOICES, distanceChoice } from "./race-logic";

describe("distanceChoice", () => {
  it("brak dystansu → domyślnie 10 km", () => {
    expect(distanceChoice(null)).toBe("k10");
  });
  it("rozpoznaje dystanse standardowe", () => {
    expect(distanceChoice(5)).toBe("k5");
    expect(distanceChoice(10)).toBe("k10");
    expect(distanceChoice(21.0975)).toBe("hm");
    expect(distanceChoice(42.195)).toBe("marathon");
  });
  it("toleruje zaokrąglenie do 0,01 km, a inne dystanse to „other”", () => {
    expect(distanceChoice(21.1)).toBe("hm");
    expect(distanceChoice(42.2)).toBe("marathon");
    expect(distanceChoice(15)).toBe("other");
    expect(distanceChoice(5.5)).toBe("other");
  });
  it("każda wartość z DISTANCE_CHOICES mapuje się na swój klucz", () => {
    for (const [key, km] of Object.entries(DISTANCE_CHOICES)) expect(distanceChoice(km)).toBe(key);
  });
});

describe("countdownText", () => {
  it("przed startem, w dniu startu i po nim", () => {
    expect(countdownText("2027-04-01", "2027-04-13")).toBe("za 12 dni");
    expect(countdownText("2027-04-13", "2027-04-13")).toBe("dziś");
    expect(countdownText("2027-04-14", "2027-04-13")).toBe("1 dzień temu");
  });
});
