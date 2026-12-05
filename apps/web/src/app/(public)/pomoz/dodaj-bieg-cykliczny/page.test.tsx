import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseRecurringRun } from "@wydolni/core/recurring-runs";
import { buildRecurringFile, EMPTY_RECURRING_FORM } from "@wydolni/core/recurring-file-builder";
import sitemap from "@/app/sitemap";
import { newRecurringFileUrl } from "@/lib/help-paths";
import Page, { metadata } from "./page";

describe("/pomoz/dodaj-bieg-cykliczny", () => {
  it("renders the rules, the required fields and no placeholder keys", () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain("Zasady");
    for (const label of ["Nazwa biegu", "Miasto", "Dzień tygodnia", "Godzina startu", "Miejsce startu", "Strona organizatora"]) expect(html).toContain(label);
    expect(html).toContain("(wymagane)");
    expect(html).not.toMatch(/help\.recurringBuilder|undefined/);
    expect(html).toContain('"@type":"BreadcrumbList"');
  });

  it("has a canonical URL and is listed in the sitemap", () => {
    expect(String(metadata.alternates?.canonical)).toMatch(/\/pomoz\/dodaj-bieg-cykliczny$/);
    expect(sitemap().map((e) => new URL(e.url).pathname)).toContain("/pomoz/dodaj-bieg-cykliczny");
  });
});

describe("newRecurringFileUrl", () => {
  it("points at the new-file page of content/cykliczne and round-trips the JSON", () => {
    const built = buildRecurringFile(
      { ...EMPTY_RECURRING_FORM, name: "Bieg Testowy", city: "Gdańsk", weekday: "6", time: "09:00", startPlace: "Park", sourceUrl: "https://organizator.example/" },
      "2026-12-05",
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const url = new URL(newRecurringFileUrl(built.filename, built.json));
    expect(url.origin + url.pathname).toBe("https://github.com/mrapp-pl/wydolni/new/main/content/cykliczne");
    expect(url.searchParams.get("filename")).toBe("bieg-testowy-gdansk.json");
    expect(parseRecurringRun(JSON.parse(url.searchParams.get("value") ?? "")).ok).toBe(true);
  });
});
