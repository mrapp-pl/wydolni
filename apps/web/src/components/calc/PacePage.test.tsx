import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PACE_PAGES, pacePageSlug } from "@wydolni/core/pace-table";
import { PacePage } from "./PacePage";

describe("PacePage template (UX direction §5.2)", () => {
  const pace = PACE_PAGES[0];
  const html = renderToStaticMarkup(<PacePage paceSecPerKm={pace} />);

  it("opens with the in-short box and ends with one next-step card", () => {
    expect(html).toContain('id="in-short"');
    expect(html.match(/Następny krok/g)).toHaveLength(1);
    expect(html.indexOf('id="in-short"')).toBeLessThan(html.indexOf("<table"));
  });

  it("keeps every other pace page linked in the HTML, inside a disclosure", () => {
    const others = PACE_PAGES.filter((p) => p !== pace);
    for (const p of others) expect(html).toContain(`href="/tabela-tempa/${pacePageSlug(p)}"`);
    expect(html).toContain(`(${others.length})</span>`);
    expect(html).toMatch(/<details[^>]*>\s*<summary[^>]*>\s*<span>Inne tempa/);
  });

  it("shows the FAQ as disclosures and keeps the table caption", () => {
    expect(html).toMatch(/<details/);
    expect(html).toContain("<caption");
  });
});
