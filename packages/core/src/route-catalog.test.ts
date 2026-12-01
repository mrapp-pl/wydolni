import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { haversineM } from "./activity-model";
import { ROUTE_PRIVACY_RADIUS_M, parseRoute, trackLengthKm, trimRouteTrack, validateRoutes } from "./route-catalog";

const valid = {
  id: "petla-przyklad",
  name: "Pętla przykładowa",
  city: "Przykładowo",
  citySlug: "przykladowo",
  distanceKm: 5,
  ascentM: 12,
  surface: "asfalt",
  notes: "Płaska pętla wokół parku, dużo cienia.",
  license: "CC-BY-4.0",
};

// Prosta linia na południku: 0,001° szerokości ≈ 111 m.
const line = (n: number) => Array.from({ length: n }, (_, i) => ({ lat: 50 + i * 0.001, lon: 20 }));

describe("parseRoute", () => {
  it("przyjmuje wpis bez śladu", () => {
    expect(parseRoute(valid).ok).toBe(true);
  });

  it.each([
    ["autor", { ...valid, author: "Jan Kowalski" }],
    ["e-mail w opisie", { ...valid, notes: "pisz na jan@example.org" }],
    ["adres www w opisie", { ...valid, notes: "Mapa: https://example.org/x" }],
    ["brak zgody na licencję", { ...valid, license: undefined }],
    ["inna licencja", { ...valid, license: "MIT" }],
    ["zła nawierzchnia", { ...valid, surface: "beton" }],
    ["dystans 0", { ...valid, distanceKm: 0 }],
    ["slug z wielkiej litery", { ...valid, id: "Petla" }],
    ["ślad z czasem", { ...valid, track: [{ lat: 50, lon: 20, time: "2026-01-01T00:00:00Z" }, { lat: 50.01, lon: 20 }] }],
    ["ślad jednopunktowy", { ...valid, track: [{ lat: 50, lon: 20 }] }],
    ["szerokość poza zakresem", { ...valid, track: [{ lat: 95, lon: 20 }, { lat: 50, lon: 20 }] }],
  ])("odrzuca: %s", (_name, input) => {
    expect(parseRoute(input).ok).toBe(false);
  });

  it("sprawdza zgodność długości śladu z dystansem", () => {
    const track = line(46); // ok. 5 km
    expect(parseRoute({ ...valid, track }).ok).toBe(true);
    expect(parseRoute({ ...valid, distanceKm: 2, track }).ok).toBe(false);
    expect(parseRoute({ ...valid, distanceKm: 20, track }).ok).toBe(false);
  });

  it("nie przyjmuje wartości spoza obiektu", () => {
    expect(parseRoute(null).ok).toBe(false);
    expect(parseRoute([]).ok).toBe(false);
  });
});

describe("trimRouteTrack", () => {
  it("usuwa punkty w promieniu 200 m od startu i mety i nie zmienia wejścia", () => {
    const original = line(21); // ok. 2,2 km
    const copy = JSON.stringify(original);
    const trimmed = trimRouteTrack(original);
    expect(JSON.stringify(original)).toBe(copy);
    expect(trimmed.length).toBeLessThan(original.length);
    for (const p of trimmed) {
      expect(haversineM(original[0]!, p)).toBeGreaterThan(ROUTE_PRIVACY_RADIUS_M);
      expect(haversineM(original[original.length - 1]!, p)).toBeGreaterThan(ROUTE_PRIVACY_RADIUS_M);
    }
    expect(trimmed[0]).toEqual(original[2]); // punkty 0 i 111 m są w strefie, 222 m już poza nią
  });

  it("pętla: start i meta w jednym miejscu — strefa wokół niego", () => {
    const loop = [...line(11), ...line(11).reverse()];
    const trimmed = trimRouteTrack(loop);
    expect(trimmed.some((p) => haversineM(loop[0]!, p) <= ROUTE_PRIVACY_RADIUS_M)).toBe(false);
  });

  it("pusta lista i trasa w całości w strefie dają []", () => {
    expect(trimRouteTrack([])).toEqual([]);
    expect(trimRouteTrack(line(2))).toEqual([]);
  });

  it("przycięty ślad przechodzi walidację", () => {
    const trimmed = trimRouteTrack(line(46));
    expect(trackLengthKm(trimmed)).toBeLessThan(5);
    expect(parseRoute({ ...valid, track: trimmed }).ok).toBe(true);
  });
});

describe("validateRoutes", () => {
  it("wykrywa duplikat id i złą ścieżkę", () => {
    const errors = validateRoutes([
      { file: "przykladowo/petla-przyklad.json", data: valid },
      { file: "inne/petla-przyklad.json", data: valid },
    ]);
    expect(errors.some((e) => e.includes("duplikat"))).toBe(true);
    expect(errors.some((e) => e.includes("ścieżka musi być"))).toBe(true);
  });

  it("wszystkie pliki z content/trasy są poprawne", () => {
    const root = join(__dirname, "..", "..", "..", "content", "trasy");
    if (!existsSync(root)) return;
    const files = readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .flatMap((d) =>
        readdirSync(join(root, d.name))
          .filter((n) => n.endsWith(".json"))
          .map((n) => ({ file: `${d.name}/${n}`, data: JSON.parse(readFileSync(join(root, d.name, n), "utf8")) as unknown })),
      );
    expect(validateRoutes(files)).toEqual([]);
  });
});
