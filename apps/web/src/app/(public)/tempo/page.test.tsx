import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RACE_TARGETS, TEMPO_HUB_DISTANCES, tempoHubRows } from "@wydolni/core/race-targets";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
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

  it("writes every speed with one decimal so the column aligns, and does not repeat the group name as a visible caption", () => {
    const speeds = [...html.matchAll(/<td class="hidden py-2 pr-3 tabular-nums text-ink sm:table-cell">(\d+(?:,\d+)?)<\/td>/g)].map((m) => m[1]!);
    expect(speeds.length).toBeGreaterThan(0);
    for (const v of speeds) expect(v).toMatch(/^\d+,\d$/);
    expect(html).not.toMatch(/<caption class="[^"]*text-ink/);
  });

  it("hides the speed column on phones so the details link column is not clipped at 320 px (#1634)", () => {
    expect(html).toContain('class="hidden py-2 pr-3 font-medium sm:table-cell"');
    expect(html).not.toMatch(/<td class="py-2 pr-3 tabular-nums text-ink">\d/);
  });

  it("groups the pace tables by distance in disclosures, only the first one open", () => {
    expect(html.match(/<details[^>]* open/g)).toHaveLength(1);
  });

  it("shows the first 8 rows per distance and moves the rest into a nested disclosure, with every row still in the HTML", () => {
    const longer = TEMPO_HUB_DISTANCES.filter((d) => tempoHubRows(d).length > 8);
    expect(html.match(/<table/g)).toHaveLength(TEMPO_HUB_DISTANCES.length + longer.length);
    const total = TEMPO_HUB_DISTANCES.reduce((n, d) => n + tempoHubRows(d).length, 0);
    expect(html.match(/<tr data-search-text="[^"]*" class="border-b border-line last:border-0"/g)).toHaveLength(total);
    for (const d of longer) expect(html).toContain(`Pokaż wszystkie (${tempoHubRows(d).length})`);
  });

  it("lets the in-page search match every pace row by distance, time and pace (rows stay in the HTML)", () => {
    const total = TEMPO_HUB_DISTANCES.reduce((n, d) => n + tempoHubRows(d).length, 0);
    expect(html.match(/data-search-text="/g)).toHaveLength(total);
    expect(html).toContain('id="tempo-tables"');
  });

  it("gives every distance group a one-line lead-in", () => {
    for (const d of TEMPO_HUB_DISTANCES) {
      expect(tc(`calc.tempoHub.distances.${d.key}.lead` as ContentKey).length).toBeGreaterThan(20);
    }
    expect(html.match(/<p class="pb-3 text-sm text-muted">Cele od /g)).toHaveLength(TEMPO_HUB_DISTANCES.length);
  });

  it("has a visible breadcrumb trail and keeps FAQ answers in the HTML under disclosures", () => {
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/kalkulatory"');
    // The four questions sit behind one closed row, not four loose ones.
    expect(html).toContain(tc("calc.tempoHub.faqToggle"));
    for (const n of [1, 2, 3, 4]) expect(html).toContain(tc(`calc.tempoHub.faq${n}a` as ContentKey));
  });

  it("keeps every target page linked in the HTML", () => {
    for (const r of RACE_TARGETS) expect(html).toContain(`href="/tempo/${r.slug}"`);
  });
});
