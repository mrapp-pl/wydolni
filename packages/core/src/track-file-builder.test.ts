import { describe, expect, it } from "vitest";
import { parseTrack } from "./track-directory";
import { buildTrackFile, EMPTY_TRACK_FORM } from "./track-file-builder";

const valid = {
  ...EMPTY_TRACK_FORM,
  name: "Stadion Miejski",
  city: "Łódź",
  lapM: "400",
  surface: "synthetic",
  access: "public",
  lit: true,
  sourceLabel: "Oficjalna strona obiektu",
  sourceUrl: "https://www.obiekt.example/",
  verified: true,
};

describe("buildTrackFile", () => {
  it("returns a file that passes parseTrack, with the path built from city and id", () => {
    const r = buildTrackFile(valid, "2026-12-05");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.path).toBe("content/bieznie/lodz/stadion-miejski.json");
    const parsed = parseTrack(JSON.parse(r.json), r.citySlug, r.id);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.track).toMatchObject({ lapM: 400, verifiedAt: "2026-12-05", lit: true });
  });

  it("rejects sub-page URLs and non-https addresses", () => {
    for (const sourceUrl of ["https://www.obiekt.example/obiekty/stadion", "http://www.obiekt.example/", "", "https://www.obiekt.example/?a=1"]) {
      const r = buildTrackFile({ ...valid, sourceUrl }, "2026-12-05");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.sourceUrl).toContain("https://");
    }
  });

  it("rejects lap lengths outside the allowed list", () => {
    for (const lapM of ["", "500", "x", "400.5"]) {
      const r = buildTrackFile({ ...valid, lapM }, "2026-12-05");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.lapM).toContain("200");
    }
  });

  it("requires every choice, the verification tick, and refuses contact data or addresses in text", () => {
    const empty = buildTrackFile(EMPTY_TRACK_FORM, "2026-12-05");
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(Object.keys(empty.errors)).toEqual(expect.arrayContaining(["name", "city", "lapM", "surface", "access", "sourceLabel", "sourceUrl", "verified"]));
    const notVerified = buildTrackFile({ ...valid, verified: false }, "2026-12-05");
    expect(notVerified.ok).toBe(false);
    const phone = buildTrackFile({ ...valid, name: "Stadion 600 700 800" }, "2026-12-05");
    expect(!phone.ok && phone.errors.name).toMatch(/kontakt/);
    const url = buildTrackFile({ ...valid, name: "www.stadion.pl" }, "2026-12-05");
    expect(!url.ok && url.errors.name).toMatch(/adres/);
  });
});
