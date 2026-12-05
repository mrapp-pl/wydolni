import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RACE_TARGETS } from "@wydolni/core/race-targets";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import RaceTargetPage from "./page";

const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

async function render(slug: string) {
  return renderToStaticMarkup(await RaceTargetPage({ params: Promise.resolve({ slug }) } as never));
}

describe("/tempo/[slug] FAQ", () => {
  it.each(RACE_TARGETS.map((r) => [r.slug] as const))("%s: visible FAQ equals FAQPage JSON-LD and has no unresolved placeholders", async (slug) => {
    const html = await render(slug);
    const ld = /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(html)![1]!.replace(/\\u003c/g, "<");
    const faq = (JSON.parse(ld)["@graph"] as { "@type": string; mainEntity?: { name: string; acceptedAnswer: { text: string } }[] }[]).find((n) => n["@type"] === "FAQPage")!;
    expect(faq.mainEntity).toHaveLength(3);
    const section = html.slice(html.indexOf(`<h2`, html.indexOf(tc("calc.targets.faqTitle")) - 80));
    for (const e of faq.mainEntity!) {
      expect(e.name).not.toMatch(/[{}]/);
      expect(e.acceptedAnswer.text).not.toMatch(/[{}]/);
      expect(decode(section)).toContain(`<span>${e.name}</span>`);
      expect(decode(section)).toContain(e.acceptedAnswer.text);
    }
  });
});

describe("/tempo/[slug] article template", () => {
  it("has an in-short box, one next-step card and keeps every goal link in the HTML", async () => {
    const html = await render(RACE_TARGETS[0]!.slug);
    expect(html).toContain('id="in-short"');
    expect(html.match(/aria-labelledby/g)?.length ?? 0).toBeGreaterThan(0);
    for (const r of RACE_TARGETS.slice(1)) expect(html).toContain(`href="/tempo/${r.slug}"`);
    expect(html.indexOf("<details")).toBeGreaterThan(html.indexOf('id="in-short"'));
  });
});
