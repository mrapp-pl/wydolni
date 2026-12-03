import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { decodeCalcState } from "@wydolni/core/calc-state";
import { parseGroupState } from "@wydolni/core/group-session-url";
import { parseOutlineState } from "@wydolni/core/outline-url";
import { KIT_TOOLS } from "@/lib/club-kit";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);
const pagesDir = resolve(__dirname, "../..");

/** Katalog strony dla ścieżki z adresu (bez zapytania); kalkulatory mają jedną dynamiczną trasę. */
const routeExists = (href: string): boolean => {
  const path = href.split("?")[0]!;
  if (path.startsWith("/kalkulatory/")) return existsSync(join(pagesDir, "kalkulatory/[slug]/page.tsx"));
  return existsSync(join(pagesDir, path, "page.tsx"));
};

describe("/dla-klubow/zestaw (#270)", () => {
  it("ma tytuł, opis do 160 znaków i canonical na siebie", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(70);
    expect(String(metadata.description).length).toBeGreaterThan(80);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/dla-klubow\/zestaw$/);
  });

  it("linkuje co najmniej 4 narzędzia i każdy cel istnieje", () => {
    expect(KIT_TOOLS.length).toBeGreaterThanOrEqual(4);
    for (const tool of KIT_TOOLS) {
      expect(routeExists(tool.href), tool.href).toBe(true);
      expect(html).toContain(`href="${tool.href.replace(/&/g, "&amp;")}"`);
    }
  });

  it("linki z przykładem odczytują się z powrotem przez istniejące helpery", () => {
    const query = (id: string) => new URLSearchParams(KIT_TOOLS.find((x) => x.id === id)!.href.split("?")[1]);
    expect(parseGroupState(query("group")).groups).toHaveLength(2);
    expect(parseOutlineState(query("outline")).reps).toBeGreaterThan(0);
    const pace = decodeCalcState("pace", query("pace"));
    expect(pace.accepted).toBeGreaterThan(0);
    expect(pace.state.distance).toBe("hm");
    expect(pace.state.time).toBe("1:45:00");
  });

  it("ma jeden h1, listę kontrolną i przyciski kopiowania, bez formularza, zapisu i śledzenia", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<li>/g)!.length).toBeGreaterThanOrEqual(6);
    expect(html.match(/aria-label="Skopiuj link do narzędzia/g)).toHaveLength(KIT_TOOLS.length);
    expect(html).not.toMatch(/<form|<input|<iframe/);
  });

  it("jest w sitemapie i linkowana z /dla-klubow", async () => {
    expect(sitemap().some((e) => e.url.endsWith("/dla-klubow/zestaw"))).toBe(true);
    const { default: Clubs } = await import("../page");
    expect(renderToStaticMarkup(<Clubs />)).toContain('href="/dla-klubow/zestaw"');
  });
});
