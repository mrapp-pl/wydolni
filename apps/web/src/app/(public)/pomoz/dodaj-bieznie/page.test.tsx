import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseTrack } from "@wydolni/core/track-directory";
import { buildTrackFile, EMPTY_TRACK_FORM } from "@wydolni/core/track-file-builder";
import sitemap from "@/app/sitemap";
import { newTrackFileUrl } from "@/lib/help-paths";
import Page, { metadata } from "./page";

describe("/pomoz/dodaj-bieznie", () => {
  it("renders the rules, the required fields and no placeholder keys", () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain("Zasady");
    for (const label of ["Nazwa obiektu", "Miasto", "Długość okrążenia", "Nawierzchnia", "Dostęp", "Strona główna źródła"]) expect(html).toContain(label);
    expect(html).toContain("(wymagane)");
    expect(html).not.toMatch(/help\.trackBuilder|undefined/);
    expect(html).toContain('"@type":"BreadcrumbList"');
  });

  it("has a canonical URL and is listed in the sitemap", () => {
    expect(String(metadata.alternates?.canonical)).toMatch(/\/pomoz\/dodaj-bieznie$/);
    expect(sitemap().map((e) => new URL(e.url).pathname)).toContain("/pomoz/dodaj-bieznie");
  });
});

describe("newTrackFileUrl", () => {
  it("points at the city folder under content/bieznie and round-trips the JSON", () => {
    const built = buildTrackFile(
      { ...EMPTY_TRACK_FORM, name: "Stadion Miejski", city: "Gdańsk", lapM: "400", surface: "synthetic", access: "public", sourceLabel: "Oficjalna strona", sourceUrl: "https://www.obiekt.example/", verified: true },
      "2026-12-05",
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const url = new URL(newTrackFileUrl(built.citySlug, built.filename, built.json));
    expect(url.origin + url.pathname).toBe("https://github.com/mrapp-pl/wydolni/new/main/content/bieznie/gdansk");
    expect(url.searchParams.get("filename")).toBe("stadion-miejski.json");
    expect(parseTrack(JSON.parse(url.searchParams.get("value") ?? ""), built.citySlug, built.id).ok).toBe(true);
  });
});
