import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildCityFile } from "@wydolni/core/city-file-builder";
import { parseCityPage } from "@wydolni/core/city-pages";
import sitemap from "@/app/sitemap";
import { newCityFileUrl } from "@/lib/help-paths";
import Pomoz from "../page";
import Page, { metadata } from "./page";

describe("/pomoz/dodaj-miasto", () => {
  it("renders the rules, the required fields and no placeholder keys", () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain("Zasady");
    for (const label of ["Nazwa miasta", "Miejscownik", "Krótki opis dla biegacza", "Miejsce 1: nazwa", "Źródło 1: strona główna"]) expect(html).toContain(label);
    expect(html).toContain("(wymagane)");
    expect(html).not.toMatch(/help\.cityBuilder|undefined/);
    expect(html).toContain('"@type":"BreadcrumbList"');
  });

  it("has a canonical URL, is listed in the sitemap and linked from /pomoz", async () => {
    expect(String(metadata.alternates?.canonical)).toMatch(/\/pomoz\/dodaj-miasto$/);
    expect(sitemap().map((e) => new URL(e.url).pathname)).toContain("/pomoz/dodaj-miasto");
    const html = renderToStaticMarkup(await Pomoz());
    expect(html).toContain('href="/pomoz/dodaj-miasto"');
  });
});

describe("newCityFileUrl", () => {
  it("points at the new-file page of content/miasta with the file prefilled, and round-trips the JSON", () => {
    const built = buildCityFile(
      {
        name: "Gdynia",
        locative: "Gdyni",
        intro: "Miasto nad morzem z długą promenadą i lasami trójmiejskiego parku krajobrazowego.",
        places: [
          { name: "Bulwar Nadmorski", note: "Płaska promenada wzdłuż plaży.", features: ["flat"] },
          { name: "Kępa Redłowska", note: "Zalesiony klif z gruntowymi ścieżkami.", features: ["unpaved"] },
          { name: "Park Kolibki", note: "Park z alejkami i pętlami w lesie.", features: [] },
        ],
        sources: [{ label: "Gdynia — oficjalny serwis miasta", url: "https://www.gdynia.pl/" }],
        verifiedToday: false,
      },
      "2026-12-04",
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const url = new URL(newCityFileUrl(built.slug, built.json));
    expect(url.origin + url.pathname).toBe("https://github.com/mrapp-pl/wydolni/new/main/content/miasta");
    expect(url.searchParams.get("filename")).toBe("gdynia.json");
    const value = url.searchParams.get("value") ?? "";
    expect(value).toBe(built.json);
    expect(parseCityPage(JSON.parse(value)).ok).toBe(true);
  });
});
