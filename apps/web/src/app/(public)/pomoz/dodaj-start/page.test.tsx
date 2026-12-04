import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCatalogRace } from "@wydolni/core/race-catalog";
import { buildRaceFile, EMPTY_RACE_FORM } from "@wydolni/core/race-file-builder";
import sitemap from "@/app/sitemap";
import { newRaceFileUrl } from "@/lib/help-paths";
import Page, { metadata } from "./page";

describe("/pomoz/dodaj-start", () => {
  it("renders the rules, the required fields and no placeholder keys", () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain("Zasady");
    for (const label of ["Nazwa zawodów", "Miasto", "Dzień startu", "Dystanse", "Strona organizatora"]) expect(html).toContain(label);
    expect(html).toContain("(wymagane)");
    expect(html).not.toMatch(/help\.builder|undefined/);
    expect(html).toContain('"@type":"BreadcrumbList"');
  });

  it("has a canonical URL and is listed in the sitemap", () => {
    expect(String(metadata.alternates?.canonical)).toMatch(/\/pomoz\/dodaj-start$/);
    expect(sitemap().map((e) => new URL(e.url).pathname)).toContain("/pomoz/dodaj-start");
  });
});

describe("newRaceFileUrl", () => {
  it("points at the new-file page of content/starty with the file prefilled, and round-trips the JSON", () => {
    const built = buildRaceFile(
      { ...EMPTY_RACE_FORM, name: "Bieg Testowy", city: "Gdańsk", date: "2027-05-01", presetDistances: [10], sourceUrl: "https://organizator.example/" },
      "2026-12-04",
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const url = new URL(newRaceFileUrl(built.filename, built.json));
    expect(url.origin + url.pathname).toBe("https://github.com/mrapp-pl/wydolni/new/main/content/starty");
    expect(url.searchParams.get("filename")).toBe("bieg-testowy-gdansk-2027.json");
    const value = url.searchParams.get("value") ?? "";
    expect(value).toBe(built.json);
    expect(parseCatalogRace(JSON.parse(value)).ok).toBe(true);
  });
});
