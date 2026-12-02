import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RUN_WALK_STAGES } from "@wydolni/core/run-walk";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

describe("/plany/marszobieg-z-wozkiem", () => {
  it("has its own title, description and canonical", () => {
    expect(String(metadata.title)).toContain("z wózkiem");
    expect(String(metadata.description).length).toBeGreaterThan(80);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/plany\/marszobieg-z-wozkiem$/);
  });

  it("shows one h1 and one table row per core stage", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    const rows = html.match(/<tbody[\s\S]*<\/tbody>/)?.[0].match(/<tr/g) ?? [];
    expect(rows).toHaveLength(RUN_WALK_STAGES.length);
  });

  it("describes effort only: no pace, heart rate or calorie wording, no broken times", () => {
    expect(text).toContain("pełne zdanie");
    expect(text).not.toMatch(/min\/km|km\/h|tempo:|tętn|puls|bpm|kalori|schudn|diagnoz/i);
    expect(text).not.toMatch(/\d:60/);
  });

  it("carries exactly the fixed safety line and no other stroller or medical advice", () => {
    expect(text).toContain("Sprawdź instrukcję wózka i zapytaj pediatrę o wiek dziecka i wyposażenie.");
    expect(text).not.toMatch(/lat dziecka|miesięcy|miesiące życia|amortyzac|koła|pas bezpieczeństwa|hamulec/i);
  });

  it("has JSON-LD: Article, FAQPage and BreadcrumbList, and FAQ text matches the visible text", () => {
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
    const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as {
      "@type": string;
      mainEntity?: { name: string; acceptedAnswer: { text: string } }[];
    }[];
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    const decode = (v: string) => v.replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
    const visible = decode(html.replace(/<script[\s\S]*?<\/script>/g, ""));
    for (const i of graph[1]!.mainEntity ?? []) {
      expect(visible).toContain(i.name);
      expect(visible).toContain(i.acceptedAnswer.text);
    }
  });

  it("is in the sitemap and links only to pages that are", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/plany/marszobieg-z-wozkiem");
    for (const href of html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
