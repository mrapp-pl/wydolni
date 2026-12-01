import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RUN_WALK_STAGES } from "@wydolni/core/run-walk";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

describe("/plany/od-zera-do-5-km", () => {
  it("ma własny tytuł, opis i canonical na siebie", () => {
    expect(String(metadata.title)).toContain("od zera do 5 km");
    expect(String(metadata.description).length).toBeGreaterThan(80);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/plany\/od-zera-do-5-km$/);
  });

  it("pokazuje jeden h1 i wiersz tabeli na każdy etap z core", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    const rows = html.match(/<tbody[\s\S]*<\/tbody>/)?.[0].match(/<tr/g) ?? [];
    expect(rows).toHaveLength(RUN_WALK_STAGES.length);
  });

  it("ma zastrzeżenie, że to nie porada medyczna, i nie stawia diagnoz", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).toContain("lekarz");
    expect(text).not.toMatch(/diagnoz|leczeni|choroba cię|schudniesz|kalori/i);
  });

  it("ma formularz „Dodaj plan do kalendarza” (.ics) bez wysyłania danych", () => {
    expect(text).toContain("Dodaj plan do kalendarza");
    expect(text).toContain("Pobierz plik .ics");
    expect(text).toContain("nic nie jest wysyłane");
  });

  it("ma JSON-LD: Article, FAQPage i BreadcrumbList", () => {
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
    const types = (JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as { "@type": string }[]).map((n) => n["@type"]);
    expect(types).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
  });

  it("linkuje do narzędzi, które istnieją w sitemap, a sama jest w sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/plany/od-zera-do-5-km");
    for (const href of html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("ma 6 pytań FAQ, a JSON-LD FAQPage powtarza widoczną treść słowo w słowo", () => {
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
    const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as {
      "@type": string;
      mainEntity?: { name: string; acceptedAnswer: { text: string } }[];
    }[];
    const items = graph.find((n) => n["@type"] === "FAQPage")?.mainEntity ?? [];
    expect(items).toHaveLength(6);
    const decode = (v: string) => v.replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
    const visible = decode(html.replace(/<script[\s\S]*?<\/script>/g, ""));
    for (const i of items) {
      expect(visible).toContain(i.name);
      expect(visible).toContain(i.acceptedAnswer.text);
    }
  });
});
