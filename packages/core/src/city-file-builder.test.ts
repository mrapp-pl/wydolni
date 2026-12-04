import { describe, expect, it } from "vitest";
import { buildCityFile, EMPTY_CITY_FORM, type CityFormInput } from "./city-file-builder";
import { parseCityPage } from "./city-pages";

const valid: CityFormInput = {
  name: "Łódź",
  locative: "Łodzi",
  intro: "Płaskie miasto z dużymi parkami, w których biega się o każdej porze roku.",
  places: [
    { name: "Park Poniatowskiego", note: "Duży park z alejkami w centrum miasta.", features: ["flat", "lit"] },
    { name: "Las Łagiewnicki", note: "Rozległy las na północy, ścieżki gruntowe.", features: [] },
    { name: "Park na Zdrowiu", note: "Park z pętlami o różnej długości.", features: ["traffic-free"] },
    { name: "", note: "", features: [] },
  ],
  sources: [{ label: "Łódź — oficjalny serwis miasta", url: "https://uml.lodz.pl/" }, { label: "", url: "" }],
  verifiedToday: true,
};

describe("buildCityFile", () => {
  it("round-trips: the output parses with the city-pages schema", () => {
    const r = buildCityFile(valid, "2026-12-04");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.filename).toBe("lodz.json");
    const parsed = parseCityPage(JSON.parse(r.json));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.city.places).toHaveLength(3);
      expect(parsed.city.verifiedAt).toBe("2026-12-04");
      expect(parsed.city.places[0]?.features).toEqual(["lit", "flat"]);
    }
  });

  it("verifiedAt is null when the box is not ticked", () => {
    const r = buildCityFile({ ...valid, verifiedToday: false }, "2026-12-04");
    expect(r.ok && JSON.parse(r.json).verifiedAt).toBeNull();
  });

  it("an empty form fails with messages on the right fields", () => {
    const r = buildCityFile(EMPTY_CITY_FORM, "2026-12-04");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    for (const key of ["name", "locative", "intro", "places", "sources"]) expect(r.errors[key], key).toBeTruthy();
  });

  it("maps row errors to the row and field", () => {
    const bad: CityFormInput = {
      ...valid,
      places: [{ name: "Park", note: "Zobacz www.example.pl", features: [] }, ...valid.places.slice(1)],
      sources: [{ label: "Miasto", url: "https://uml.lodz.pl/podstrona" }],
    };
    const r = buildCityFile(bad, "2026-12-04");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors["places.0.note"]).toBeTruthy();
    expect(r.errors["sources.0.url"]).toBeTruthy();
  });

  it("fewer than three filled places is an error on `places`", () => {
    const r = buildCityFile({ ...valid, places: valid.places.slice(0, 2) }, "2026-12-04");
    expect(!r.ok && r.errors.places).toBeTruthy();
  });

  it("a half-filled row is validated, not silently dropped", () => {
    const r = buildCityFile({ ...valid, places: [...valid.places.slice(0, 3), { name: "Park bez opisu", note: "", features: [] }] }, "2026-12-04");
    expect(!r.ok && r.errors["places.3.note"]).toBeTruthy();
  });
});
