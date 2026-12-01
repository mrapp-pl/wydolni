import { describe, expect, it } from "vitest";
import { outfitFor, windChillC } from "./outfit";

const base = { windKmh: 0, rain: "none" } as const;

describe("windChillC", () => {
  it("bez wiatru albo w cieple = temperatura", () => {
    expect(windChillC(0, 4.9)).toBe(0);
    expect(windChillC(15, 40)).toBe(15);
  });
  it("wzór kanadyjski: -10 °C i 30 km/h ≈ -19,5 °C", () => {
    expect(windChillC(-10, 30)).toBeCloseTo(-19.5, 0);
  });
  it("wiatr obniża odczuwalną temperaturę", () => {
    expect(windChillC(5, 25)).toBeLessThan(5);
  });
});

describe("outfitFor", () => {
  it("mróz −20 °C: trzy warstwy na górze, grube rękawiczki, ciepła czapka", () => {
    const o = outfitFor({ tempC: -20, ...base })!;
    expect(o.dressForC).toBe(-10);
    expect(o.top.length).toBe(3);
    expect(o.hands[0]).toMatch(/grube/);
    expect(o.head[0]).toBe("ciepła czapka");
  });
  it("silny mróz z wiatrem: najcieplejszy zestaw", () => {
    const o = outfitFor({ tempC: -10, windKmh: 30, rain: "none" })!;
    expect(o.feelsLikeC).toBeCloseTo(-19.5, 0);
    expect(o.hands).toEqual(["grube rękawiczki lub łapawice"]);
    expect(o.top).toContain("kurtka wiatroszczelna");
  });
  it("5 °C bez wiatru: do ubioru 15 °C — lekka koszulka z krótkim rękawem", () => {
    const o = outfitFor({ tempC: 5, ...base })!;
    expect(o.dressForC).toBe(15);
    expect(o.top).toEqual(["lekka koszulka z krótkim rękawem lub top"]);
  });
  it("ciepło (20 °C): krótkie spodenki, bez rękawiczek", () => {
    const o = outfitFor({ tempC: 20, ...base })!;
    expect(o.bottom).toEqual(["krótkie spodenki"]);
    expect(o.hands).toEqual([]);
  });
  it("próg -5 °C do ubioru: -15,1 → grube rękawiczki, -15 → zwykłe", () => {
    expect(outfitFor({ tempC: -15.1, ...base })!.hands[0]).toMatch(/grube/);
    expect(outfitFor({ tempC: -15, ...base })!.hands[0]).toBe("rękawiczki");
  });
  it("próg 0 °C do ubioru: -10,1 → rękawiczki, -10 → cienkie", () => {
    expect(outfitFor({ tempC: -10.1, ...base })!.hands[0]).toBe("rękawiczki");
    expect(outfitFor({ tempC: -10, ...base })!.hands[0]).toBe("cienkie rękawiczki");
  });
  it("wiatr przy 0 °C zmienia zestaw na cieplejszy", () => {
    const calm = outfitFor({ tempC: 0, ...base })!;
    const windy = outfitFor({ tempC: 0, windKmh: 40, rain: "none" })!;
    expect(windy.feelsLikeC).toBeLessThan(calm.feelsLikeC);
    expect(windy.dressForC).toBeLessThan(calm.dressForC);
  });
  it("deszcz dodaje kurtkę przeciwdeszczową i czapkę z daszkiem, nie zmienia progów", () => {
    const dry = outfitFor({ tempC: 12, ...base })!;
    const wet = outfitFor({ tempC: 12, windKmh: 0, rain: "heavy" })!;
    expect(wet.dressForC).toBe(dry.dressForC);
    expect(wet.top).toContain("kurtka przeciwdeszczowa");
    expect(wet.head.some((h) => h.includes("daszkiem"))).toBe(true);
    expect(outfitFor({ tempC: 12, windKmh: 0, rain: "light" })!.top).toContain("lekka kurtka przeciwdeszczowa");
  });
  it("upał: tylko ubiór, bez ostrzeżeń", () => {
    const o = outfitFor({ tempC: 35, ...base })!;
    expect(JSON.stringify(o)).not.toMatch(/uwaga|ostrze|zagro/i);
  });
  it("wartości spoza zakresu i NaN → null", () => {
    expect(outfitFor({ tempC: -41, ...base })).toBeNull();
    expect(outfitFor({ tempC: 46, ...base })).toBeNull();
    expect(outfitFor({ tempC: 10, windKmh: -1, rain: "none" })).toBeNull();
    expect(outfitFor({ tempC: 10, windKmh: 121, rain: "none" })).toBeNull();
    expect(outfitFor({ tempC: Number.NaN, ...base })).toBeNull();
  });
});
