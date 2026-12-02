import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { slopePace } from "@wydolni/core/treadmill";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/profil-wysokosciowy-trasy", () => {
  it("has title <= 60 chars, description <= 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/profil-wysokosciowy-trasy$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("takes the worked example from core (5 % grade, 6:00 flat pace)", () => {
    const sp = slopePace(360, 5)!;
    expect(text).toContain("nachylenie 5 %");
    expect(text).toContain(`${sp.paceLabel} min/km`);
    expect(text).toContain(`o ${sp.deltaSecPerKm} s/km wolniej`);
  });

  it("states it is an estimate and gives no medical advice", () => {
    expect(text).toContain("nie pomiar i nie porada treningowa ani medyczna");
    expect(text).not.toMatch(/zdrow|kontuzj|lekarz|dieta/i);
  });

  it("has Article (with dateModified), FAQPage with 3 entries and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/profil-wysokosciowy-trasy");
    expect(GUIDES.map((g) => g.slug)).toContain("profil-wysokosciowy-trasy");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links).toContain("/narzedzia/tempo-na-trasie");
    expect(links).toContain("/poradniki/bieganie-pod-gore");
    expect(links).toContain("/poradniki/jak-rozlozyc-tempo-na-dystansie");
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
