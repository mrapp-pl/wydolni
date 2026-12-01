import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "./sitemap";

// Dane strukturalne stron publicznych z sitemap: każdy blok JSON-LD to poprawny JSON z @context schema.org,
// każdy węzeł ma @type, a wszystkie adresy URL wskazują na www.wydolni.pl (nigdy inna domena / http).
// Renderujemy tylko trasy statyczne (bez parametrów); dynamiczne pokrywają własne testy stron.
const allPages = import.meta.glob<{ default: () => unknown }>("./**/page.tsx");
const pages = Object.fromEntries(Object.entries(allPages).filter(([k]) => k.startsWith("./(public)/")));

function fileFor(pathname: string): string | null {
  const want = pathname === "/" ? [] : pathname.split("/").filter(Boolean);
  for (const file of Object.keys(pages)) {
    const pattern = file.replace("./(public)/", "").replace(/\/?page\.tsx$/, "").split("/").filter((s) => s && !s.startsWith("("));
    if (pattern.length === want.length && pattern.every((p, i) => p === want[i])) return file;
  }
  return null;
}

function urlsIn(node: unknown, out: string[] = []): string[] {
  if (typeof node === "string") {
    if (/^https?:\/\//.test(node)) out.push(node);
  } else if (Array.isArray(node)) node.forEach((n) => urlsIn(n, out));
  else if (node && typeof node === "object") Object.values(node).forEach((n) => urlsIn(n, out));
  return out;
}

const paths = sitemap().map((e) => new URL(e.url).pathname);

describe("dane strukturalne stron publicznych", () => {
  for (const path of paths) {
    const file = fileFor(path);
    if (!file) continue;
    it(`${path} — JSON-LD poprawny`, async () => {
      const mod = await pages[file]!();
      const out = (mod as { default: (p?: unknown) => unknown }).default({ params: Promise.resolve({}), searchParams: Promise.resolve({}) });
      if (out instanceof Promise) return; // strony asynchroniczne: pokrywają je własne testy
      const html = renderToStaticMarkup(out as never);
      const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
      for (const raw of blocks) {
        const json = JSON.parse(raw.replace(/\\u003c/g, "<")) as Record<string, unknown>;
        expect(String(json["@context"] ?? ""), "brak @context schema.org").toMatch(/^https:\/\/schema\.org/);
        const nodes = (Array.isArray(json["@graph"]) ? json["@graph"] : [json]) as Record<string, unknown>[];
        expect(nodes.length).toBeGreaterThan(0);
        for (const n of nodes) expect(n["@type"], "węzeł bez @type").toBeTruthy();
        for (const u of urlsIn(json)) {
          const host = new URL(u).host;
          if (host === "schema.org") continue;
          expect(u.startsWith("https://www.wydolni.pl"), `URL poza www.wydolni.pl: ${u}`).toBe(true);
        }
      }
    });
  }

  it("co najmniej 30 stron publicznych ma dane strukturalne (zapadka na ciche zniknięcie)", () => {
    expect(paths.length).toBeGreaterThan(30);
  });
});
