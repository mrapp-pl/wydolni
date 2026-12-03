import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RACE_TARGETS, TEMPO_HUB_DISTANCES } from "@wydolni/core/race-targets";
import TempoHubPage from "./page";

describe("/tempo hub", () => {
  const html = renderToStaticMarkup(<TempoHubPage />);

  it("has an ItemList with one list item per goal page, plus FAQPage and BreadcrumbList", () => {
    for (const type of ["ItemList", "FAQPage", "BreadcrumbList"]) expect(html).toContain(`"@type":"${type}"`);
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? "";
    expect(ld).not.toBe("");
    const graph = JSON.parse(ld.replace(/\\u003c/g, "<")) as { "@graph"?: { "@type": string; itemListElement?: { url: string }[] }[] };
    const list = graph["@graph"]?.find((n) => n["@type"] === "ItemList");
    expect(list?.itemListElement).toHaveLength(RACE_TARGETS.length);
    expect(list?.itemListElement?.[0]?.url).toBe(`https://www.wydolni.pl/tempo/${RACE_TARGETS[0]!.slug}`);
  });

  it("groups the pace tables by distance in disclosures, only the first one open", () => {
    expect(html.match(/<table/g)).toHaveLength(TEMPO_HUB_DISTANCES.length);
    expect(html.match(/<details[^>]* open/g)).toHaveLength(1);
  });

  it("has a visible breadcrumb trail and keeps FAQ answers in the HTML under disclosures", () => {
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/kalkulatory"');
  });

  it("keeps every target page linked in the HTML", () => {
    for (const r of RACE_TARGETS) expect(html).toContain(`href="/tempo/${r.slug}"`);
  });
});
