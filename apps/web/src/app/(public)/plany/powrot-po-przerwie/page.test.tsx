import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BREAK_RULES } from "@wydolni/core/plan-adapt";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

describe("/plany/powrot-po-przerwie", () => {
  it("ma własny tytuł, opis i canonical na siebie", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(String(metadata.description).length).toBeGreaterThan(80);
    expect(String(metadata.description).length).toBeLessThanOrEqual(200);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/plany\/powrot-po-przerwie$/);
  });

  it("ma jeden h1 i wiersz tabeli na każdy próg z core", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    const rows = html.match(/<tbody[\s\S]*<\/tbody>/)?.[0].match(/<tr/g) ?? [];
    expect(rows).toHaveLength(BREAK_RULES.length);
  });

  it("pokazuje liczby z BREAK_RULES (skrócenie w procentach)", () => {
    for (const r of BREAK_RULES) expect(text).toContain(`ok. ${Math.round((1 - r.factor) * 100)}%`);
  });

  it("ma zastrzeżenie i odsyła do lekarza po kontuzji", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).toContain("lekarz");
  });

  it("ma JSON-LD i jest w sitemap razem z linkowanymi stronami", () => {
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
    const types = (JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as { "@type": string }[]).map((n) => n["@type"]);
    expect(types).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/plany/powrot-po-przerwie");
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
