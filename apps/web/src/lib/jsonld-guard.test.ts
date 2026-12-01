import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { jsonLdHtml } from "@/components/calc/seo";

// Dane strukturalne (SEO): każdy <script type="application/ld+json"> w kodzie musi iść przez `jsonLdHtml`/`safeJsonLd`
// (ucieczka `<`, wspólny @context schema.org), nigdy przez surowe JSON.stringify — inaczej treść z bloga lub bazy zamknie znacznik.
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const files = walk(SRC).filter((f) => /\.tsx$/.test(f) && !/\.test\./.test(f));

describe("JSON-LD w kodzie", () => {
  const withLd = files.filter((f) => fs.readFileSync(f, "utf8").includes("application/ld+json"));

  it("znajduje strony z danymi strukturalnymi (test nie jest pusty)", () => {
    expect(withLd.length).toBeGreaterThan(20);
  });

  it("każdy skrypt JSON-LD używa jsonLdHtml albo safeJsonLd", () => {
    const bad = withLd.filter((f) => {
      const code = fs.readFileSync(f, "utf8");
      return !/jsonLdHtml\(|safeJsonLd\(/.test(code) || /__html:\s*JSON\.stringify/.test(code);
    });
    expect(bad.map((f) => path.relative(SRC, f))).toEqual([]);
  });

  it("jsonLdHtml: poprawny JSON, @context schema.org, `<` zamienione", () => {
    const html = jsonLdHtml([{ "@type": "Thing", name: "</script><b>x" }]).__html;
    expect(html).not.toContain("</script>");
    const parsed = JSON.parse(html) as { "@context": string; "@graph": Array<{ name: string }> };
    expect(parsed["@context"]).toBe("https://schema.org");
    expect(parsed["@graph"][0]!.name).toBe("</script><b>x");
  });
});
