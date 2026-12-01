import { describe, expect, it } from "vitest";
import { jsonLdHtml } from "./seo";

// JSON-LD trafia do <script type="application/ld+json"> przez dangerouslySetInnerHTML. W skrypcie przeglądarka nie
// dekoduje encji — zamknięcie znacznika `</script>` w danych musi być zablokowane ucieczką `<`.
const LS = String.fromCharCode(0x2028);
const PS = String.fromCharCode(0x2029);
const hostile = [
  "</script><script>alert(1)</script>",
  "</SCRIPT >",
  "<!--<script>",
  "<img src=x onerror=alert(1)>",
  '" onmouseover="alert(1)',
  LS + PS,
];

describe("jsonLdHtml: ładunki XSS", () => {
  const graph = hostile.map((value) => ({ "@type": "Thing", name: value, nested: { list: [value], url: `https://example.com/?q=${value}` } }));
  const { __html: html } = jsonLdHtml(graph);

  it("nie zawiera surowego `<` ani znaków końca linii JS (U+2028/2029)", () => {
    expect(html).not.toContain("<");
    expect(html).not.toMatch(new RegExp(`[${LS}${PS}]`));
    expect(html.toLowerCase()).not.toContain("</script");
  });

  it("JSON.parse zwraca dokładnie wejście (ucieczka bez utraty danych)", () => {
    expect(JSON.parse(html)).toEqual({ "@context": "https://schema.org", "@graph": graph });
  });

  it("klucze obiektów też są escapowane", () => {
    const out = jsonLdHtml([{ "</script><b>": 1 }]).__html;
    expect(out).not.toContain("<");
    expect(Object.keys((JSON.parse(out) as { "@graph": object[] })["@graph"][0]!)).toEqual(["</script><b>"]);
  });
});
