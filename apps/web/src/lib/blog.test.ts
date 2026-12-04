import { afterEach, describe, expect, it } from "vitest";
import { renderMarkdown, rssDate, siteUrl } from "./blog";

describe("renderMarkdown", () => {
  it("pomija nagłówek H1 (tytuł jest we frontmatter)", () => {
    const html = renderMarkdown("# Tytuł\n\nAkapit.");
    expect(html).not.toContain("<h1");
    expect(html).toContain("<p>Akapit.</p>");
  });

  it("escapuje surowy HTML, w tym skrypty", () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
  });

  it("usuwa obrazy (zero cudzych zdjęć)", () => {
    expect(renderMarkdown("![alt](https://example.com/a.png)")).not.toContain("<img");
  });

  it("linki zewnętrzne dostają rel, wewnętrzne nie", () => {
    const external = renderMarkdown("[a](https://example.com)");
    expect(external).toContain('<a href="https://example.com" rel="noopener noreferrer">a</a>');
    const internal = renderMarkdown("[b](/kalkulatory)");
    expect(internal).toContain('<a href="/kalkulatory">b</a>');
    expect(internal).not.toContain("rel=");
  });

  it("niebezpieczne adresy zostają samym tekstem", () => {
    for (const href of ["javascript:alert(1)", "data:text/html,x", "//evil.example"]) {
      const html = renderMarkdown(`[klik](${href})`);
      expect(html).not.toContain("<a ");
      expect(html).toContain("klik");
    }
  });

  it("linia „Źródła” jest mniejsza i spokojniejsza", () => {
    expect(renderMarkdown("**Źródła:** [x](https://example.com)")).toContain('<p class="text-sm text-muted">');
    expect(renderMarkdown("Zwykły tekst")).toContain("<p>Zwykły tekst</p>");
  });
});

describe("rssDate", () => {
  it("keeps the same calendar day in UTC and Warsaw, winter and summer (12:00 UTC)", () => {
    expect(rssDate("2026-11-30")).toBe("Mon, 30 Nov 2026 12:00:00 GMT");
    expect(rssDate("2026-07-01")).toBe("Wed, 01 Jul 2026 12:00:00 GMT");
  });
});

describe("siteUrl", () => {
  const original = process.env.SITE_URL;
  afterEach(() => {
    if (original === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = original;
  });

  it("domyślny adres i obcięcie końcowych ukośników", () => {
    delete process.env.SITE_URL;
    expect(siteUrl()).toBe("https://www.wydolni.pl");
    process.env.SITE_URL = "https://example.com///";
    expect(siteUrl()).toBe("https://example.com");
  });
});
