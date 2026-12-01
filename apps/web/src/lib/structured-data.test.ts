import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, jsonLdHtml, publisherJsonLd } from "@/components/calc/seo";

// Dane strukturalne (JSON-LD): zapadka na poziomie źródeł i pomocników, bez builda.
// Każdy skrypt ld+json idzie przez jsonLdHtml (ucieczka `<`), a pomocnicy dają poprawny schema.org na www.wydolni.pl.
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const files = walk(SRC).filter((f) => /\.tsx$/.test(f) && !/\.test\./.test(f));

describe("skrypty ld+json w kodzie", () => {
  const scripts = files.flatMap((f) =>
    [...fs.readFileSync(f, "utf8").matchAll(/<script\b[\s\S]*?<\/script>|<script\b[\s\S]*?\/>/g)]
      .filter((m) => m[0].includes("application/ld+json"))
      .map((m) => ({ file: path.relative(SRC, f), tag: m[0] })),
  );

  it("test znajduje skrypty (zabezpieczenie przed pustym regexem)", () => {
    expect(scripts.length).toBeGreaterThan(20);
  });

  it("treść każdego skryptu pochodzi z jsonLdHtml albo safeJsonLd (bez surowego JSON.stringify w HTML)", () => {
    const bad = scripts.filter((s) => !/dangerouslySetInnerHTML=\{\{? ?(jsonLdHtml\(|__html: safeJsonLd\()/.test(s.tag) || /JSON\.stringify/.test(s.tag));
    expect(bad.map((s) => s.file)).toEqual([]);
  });
});

describe("WebPage w JSON-LD", () => {
  it("każdy węzeł WebPage w źródłach ma dateModified", () => {
    const bad = files
      .filter((f) => !/blog\//.test(f))
      .flatMap((f) => {
        const src = fs.readFileSync(f, "utf8");
        return [...src.matchAll(/"@type": "WebPage"[\s\S]*?(?=\n    \},|\n    \{ "@type"|\n  \];|\},\n)/g)]
          .filter((m) => !m[0].includes("dateModified"))
          .map(() => path.relative(SRC, f));
      });
    expect(bad).toEqual([]);
  });
});

describe("pomocniki JSON-LD", () => {
  it("jsonLdHtml: poprawny JSON z @context i @graph, bez surowego `<`", () => {
    const { __html } = jsonLdHtml([{ "@type": "WebPage", name: "</script><script>alert(1)</script>" }]);
    expect(__html).not.toContain("<");
    const parsed = JSON.parse(__html) as { "@context": string; "@graph": { name: string }[] };
    expect(parsed["@context"]).toBe("https://schema.org");
    expect(parsed["@graph"][0]!.name).toBe("</script><script>alert(1)</script>");
  });

  it("breadcrumbJsonLd: pozycje od 1, adresy absolutne na www.wydolni.pl", () => {
    const bc = breadcrumbJsonLd([
      { name: "Start", path: "/" },
      { name: "Plany", path: "/plany" },
    ]);
    expect(bc["@type"]).toBe("BreadcrumbList");
    expect(bc.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    for (const i of bc.itemListElement) {
      expect(i.name.length).toBeGreaterThan(0);
      expect(new URL(i.item).origin).toBe("https://www.wydolni.pl");
    }
    expect(bc.itemListElement[1]!.item).toBe("https://www.wydolni.pl/plany");
  });

  it("publisherJsonLd: Organization z nazwą i adresem www.wydolni.pl", () => {
    const p = publisherJsonLd();
    expect(p["@type"]).toBe("Organization");
    expect(p.name).toBeTruthy();
    expect(new URL(p.url).origin).toBe("https://www.wydolni.pl");
  });

  it("publisherJsonLd: stały @id i logo (icon-512)", () => {
    const p = publisherJsonLd();
    expect(p["@id"]).toBe(`${p.url}/#organization`);
    expect(p.logo).toBe(`${p.url}/icon-512.png`);
  });

  it("żadna strona nie używa applicationCategory HealthApplication", () => {
    const out = execSync("grep -rl HealthApplication src || true", { encoding: "utf8" });
    expect(out.replace(/.*structured-data\.test\.ts\n?/, "").trim()).toBe("");
  });
});
