import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArticleLayout, articleCrumbs } from "./ArticleLayout";

const render = (extra?: Partial<Parameters<typeof ArticleLayout>[0]>) =>
  renderToStaticMarkup(
    <ArticleLayout
      title="Tytuł"
      path="/poradniki/test"
      lead="Jedno zdanie."
      modified="2026-11-30"
      disclaimer="Zastrzeżenie."
      links={[
        { href: "/kalkulatory/a", label: "Kalkulator A" },
        { href: "/plany", label: "Plany" },
        { href: "/slownik", label: "Słownik" },
      ]}
      faq={{ title: "FAQ", items: [{ q: "Pytanie?", a: "Odpowiedź." }] }}
      {...extra}
    >
      <section>
        <h2>Sekcja</h2>
      </section>
    </ArticleLayout>,
  );

describe("ArticleLayout", () => {
  it("builds the Wydolni › Poradniki › title trail", () => {
    expect(articleCrumbs("Tytuł", "/poradniki/test").map((c) => c.path)).toEqual(["/", "/poradniki", "/poradniki/test"]);
  });

  it("renders breadcrumb, one h1, in-short box, meta, disclaimer and the body", () => {
    const html = render();
    expect(html).toContain('aria-current="page"');
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("W skrócie");
    expect(html).toContain("Jedno zdanie.");
    expect(html).toContain("Zaktualizowano:");
    expect(html).toContain("Zastrzeżenie.");
    expect(html).toContain('id="article-body"');
  });

  it("makes the first link the single next step and keeps the rest under a disclosure", () => {
    const html = render();
    expect(html).toContain("Następny krok");
    expect(html.indexOf("Kalkulator A")).toBeLessThan(html.indexOf("Więcej narzędzi i poradników"));
    expect(html).toContain('href="/plany"');
    expect(html).toContain('href="/slownik"');
  });

  it("keeps FAQ answers in the DOM inside disclosures", () => {
    const html = render();
    expect(html).toContain("<details");
    expect(html).toContain("Odpowiedź.");
  });

  it("omits the next step and disclosure without links", () => {
    const html = render({ links: [] });
    expect(html).not.toContain("Następny krok");
    expect(html).not.toContain("Więcej narzędzi i poradników");
  });

  it("uses another hub in the visible trail when `hub` is given", () => {
    const hub = { name: "Plany", path: "/plany" };
    expect(articleCrumbs("Tytuł", "/plany/test", hub).map((c) => c.path)).toEqual(["/", "/plany", "/plany/test"]);
    const html = render({ hub, path: "/plany/test" });
    expect(html).toContain('href="/plany"');
    expect(html).not.toContain('href="/poradniki"');
  });
});
