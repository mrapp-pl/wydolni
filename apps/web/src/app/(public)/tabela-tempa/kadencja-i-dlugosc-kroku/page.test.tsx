import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { generateMetadata } from "./page";

describe("/tabela-tempa/kadencja-i-dlugosc-kroku", () => {
  const html = renderToStaticMarkup(<Page />);

  it("has a canonical URL pointing at itself", () => {
    expect(String(generateMetadata().alternates?.canonical)).toMatch(/\/tabela-tempa\/kadencja-i-dlugosc-kroku$/);
  });

  it("renders the 5:00 at 170 spm value (118 cm) in a captioned table", () => {
    expect(html).toContain("<caption");
    expect(html).toContain(">118<");
  });

  it("makes no claim about an ideal cadence", () => {
    expect(html).not.toMatch(/idealn|optymaln|180 kroków/i);
  });

  it("links the metronome tool and has breadcrumb, FAQ JSON-LD and copy button", () => {
    expect(html).toContain('href="/narzedzia/metronom-biegowy"');
    expect(html).toContain("BreadcrumbList");
    expect(html).toContain("FAQPage");
    expect(html).toContain("Skopiuj tabelę");
  });

  it("is in the sitemap", () => {
    expect(sitemap().some((e) => e.url.endsWith("/tabela-tempa/kadencja-i-dlugosc-kroku"))).toBe(true);
  });
});
