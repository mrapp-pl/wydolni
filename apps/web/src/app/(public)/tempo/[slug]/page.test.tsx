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
      expect(decode(section)).toContain(`<h3 class="text-md font-semibold text-ink">${e.name}</h3>`);
      expect(decode(section)).toContain(`<p class="max-w-prose text-md text-ink">${e.acceptedAnswer.text}</p>`);
    }
  });
});
