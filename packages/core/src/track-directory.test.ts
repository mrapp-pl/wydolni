import { describe, expect, it } from "vitest";
import { filterTracks, parseLapParam, parseTrack, trackCities } from "./track-directory";

const ok = {
  name: "Stadion Miejski",
  lapM: 400,
  surface: "synthetic",
  access: "public",
  lit: true,
  source: { label: "Official city site", url: "https://www.example.pl/" },
  verifiedAt: "2026-12-04",
};

describe("parseTrack", () => {
  it("accepts a valid entry and builds the id from the path", () => {
    const r = parseTrack(ok, "poznan", "stadion-miejski");
    expect(r.ok && r.track.id).toBe("poznan/stadion-miejski");
  });
  it("rejects unknown fields", () => {
    const r = parseTrack({ ...ok, rating: 5 }, "poznan", "a");
    expect(!r.ok && r.errors.join()).toContain('unknown field "rating"');
  });
  it("rejects contact data and web addresses in text", () => {
    expect(parseTrack({ ...ok, name: "Obiekt jan@example.com" }, "a", "b").ok).toBe(false);
    expect(parseTrack({ ...ok, name: "Obiekt 600 700 800" }, "a", "b").ok).toBe(false);
    expect(parseTrack({ ...ok, name: "Obiekt www.example.pl" }, "a", "b").ok).toBe(false);
  });
  it("accepts only lap lengths and enums from the fixed lists", () => {
    expect(parseTrack({ ...ok, lapM: 350 }, "a", "b").ok).toBe(false);
    expect(parseTrack({ ...ok, surface: "lava" }, "a", "b").ok).toBe(false);
    expect(parseTrack({ ...ok, access: "x" }, "a", "b").ok).toBe(false);
    expect(parseTrack({ ...ok, lit: "yes" }, "a", "b").ok).toBe(false);
  });
  it("requires an https root source and a real or null verification day", () => {
    expect(parseTrack({ ...ok, source: { label: "x", url: "https://www.example.pl/sub" } }, "a", "b").ok).toBe(false);
    expect(parseTrack({ ...ok, source: { label: "x", url: "http://www.example.pl/" } }, "a", "b").ok).toBe(false);
    expect(parseTrack({ ...ok, verifiedAt: "2026-02-30" }, "a", "b").ok).toBe(false);
    expect(parseTrack({ ...ok, verifiedAt: null }, "a", "b").ok).toBe(true);
  });
  it("rejects non-objects and bad path slugs", () => {
    expect(parseTrack(null, "a", "b").ok).toBe(false);
    expect(parseTrack(ok, "Poznań", "b").ok).toBe(false);
  });
});

describe("filterTracks / trackCities / parseLapParam", () => {
  const mk = (city: string, name: string) => {
    const r = parseTrack({ ...ok, name }, city, `t-${city}-${name.length}-${name.charCodeAt(0)}`);
    if (!r.ok) throw new Error(r.errors.join());
    return r.track;
  };
  const list = [mk("poznan", "Żeglarska"), mk("gdansk", "Alfa"), mk("poznan", "Beta")];
  it("filters by city and sorts by name in Polish order", () => {
    expect(filterTracks(list, "poznan").map((t) => t.name)).toEqual(["Beta", "Żeglarska"]);
    expect(filterTracks(list, null)).toHaveLength(3);
  });
  it("lists distinct cities", () => expect(trackCities(list)).toEqual(["gdansk", "poznan"]));
  it("accepts only listed lap lengths from the address", () => {
    expect(parseLapParam("400")).toBe(400);
    expect(parseLapParam("333")).toBe(333);
    expect(parseLapParam("123")).toBeNull();
    expect(parseLapParam("abc")).toBeNull();
    expect(parseLapParam(null)).toBeNull();
  });
});
