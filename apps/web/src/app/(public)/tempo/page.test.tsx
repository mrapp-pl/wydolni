import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RACE_TARGETS } from "@wydolni/core/race-targets";
import Page from "./page";

describe("/tempo structured data", () => {
  const html = renderToStaticMarkup(<Page />);

  it("has an ItemList with one list item per goal page, plus FAQPage and BreadcrumbList", () => {
    for (const type of ["ItemList", "FAQPage", "BreadcrumbList"]) expect(html).toContain(`"@type":"${type}"`);
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? "";
    expect(ld).not.toBe("");
    const graph = JSON.parse(ld.replace(/\\u003c/g, "<")) as { "@graph"?: { "@type": string; itemListElement?: { url: string }[] }[] };
    const list = graph["@graph"]?.find((n) => n["@type"] === "ItemList");
    expect(list?.itemListElement).toHaveLength(RACE_TARGETS.length);
    expect(list?.itemListElement?.[0]?.url).toBe(`https://www.wydolni.pl/tempo/${RACE_TARGETS[0]!.slug}`);
  });
});
