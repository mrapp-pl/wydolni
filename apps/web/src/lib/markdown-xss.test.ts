import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./blog";
import { renderLegalMarkdown } from "./legal";
import { DANGEROUS_HREFS, HTML_PAYLOADS, LIVE_EVENT_ATTR, LIVE_MARKUP } from "./xss-payloads";

// Dwa rendery Markdown → HTML trafiają do `dangerouslySetInnerHTML`: blog (content/blog) i Dokumenty (docs/legal).
// Ten sam zestaw ładunków przechodzi przez oba — treść pliku nigdy nie może stać się żywym HTML-em.
const renderers = [
  ["blog", renderMarkdown],
  ["Dokumenty", renderLegalMarkdown],
] as const;

function expectInert(html: string) {
  expect(html).not.toMatch(LIVE_MARKUP);
  expect(html).not.toMatch(LIVE_EVENT_ATTR);
  expect(html).not.toMatch(/href="\s*(javascript|data|vbscript):/i);
}

describe.each(renderers)("%s: render Markdown", (_name, render) => {
  it.each(HTML_PAYLOADS.map((p) => [p] as const))("surowy HTML w akapicie jest tekstem: %s", (payload) => {
    expectInert(render(`Tekst ${payload} dalej`));
  });

  it.each(HTML_PAYLOADS.map((p) => [p] as const))("surowy HTML jako osobny blok jest tekstem: %s", (payload) => {
    expectInert(render(`${payload}\n\nAkapit.`));
  });

  it("ładunek w nagłówku, cytacie, liście i tabeli jest tekstem", () => {
    const p = "<img src=x onerror=alert(1)>";
    const md = `## ${p}\n\n> ${p}\n\n- ${p}\n\n| a | b |\n|---|---|\n| ${p} | <script>alert(1)</script> |`;
    expectInert(render(md));
  });

  it("ładunek w tekście linku i w kodzie jest tekstem", () => {
    expectInert(render("[<img src=x onerror=alert(1)>](https://example.com)"));
    expectInert(render("`<script>alert(1)</script>`\n\n```html\n<script>alert(1)</script>\n```"));
  });

  it.each(DANGEROUS_HREFS.map((h) => [h] as const))("link inline z adresem %j zostaje samym tekstem", (href) => {
    const html = render(`[klik](<${href}>)`);
    expect(html).not.toMatch(/<a\b/i);
    expect(html).toContain("klik");
  });

  it("link referencyjny i autolink ze schematem javascript: nie dają <a href=javascript:>", () => {
    for (const md of ["[x][r]\n\n[r]: javascript:alert(1)", "<javascript:alert(1)>", "javascript:alert(1)"]) {
      expectInert(render(md));
    }
  });

  it("cudzysłów w adresie nie wyrywa się z atrybutu href", () => {
    const html = render('[x](<https://example.com/"onmouseover="alert(1)>)');
    expect(html).not.toMatch(LIVE_EVENT_ATTR);
    expect(html).not.toMatch(/"onmouseover=/);
  });

  it("tytuł linku z cudzysłowem nie tworzy atrybutu", () => {
    const html = render('[x](https://example.com "t\\" onmouseover=\\"alert(1)")');
    expect(html).not.toMatch(LIVE_EVENT_ATTR);
  });

  it("obraz (także z onerror w opisie) jest pomijany", () => {
    expectInert(render('![x" onerror="alert(1)](https://example.com/a.png)'));
    expect(render("![x](javascript:alert(1))")).not.toMatch(/<img/i);
  });

  it("dozwolone adresy (https, mailto, ścieżka, kotwica) dają link, a `&` w adresie jest zamieniony", () => {
    for (const href of ["https://example.com/?a=1&b=2", "mailto:biuro@example.com", "/kalkulatory", "#zrodla"]) {
      const html = render(`[ok](${href})`);
      expect(html).toContain("<a href=");
      expect(html).not.toMatch(/href="[^"]*[<>]/);
    }
    expect(render("[ok](https://example.com/?a=1&b=2)")).toContain("a=1&amp;b=2");
  });
});
