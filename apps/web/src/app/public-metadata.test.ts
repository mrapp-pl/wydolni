import { beforeAll, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";

// Some pages use "use cache"; outside the Next runtime cacheLife() throws, so it is a no-op here (as in the page tests).
vi.mock("next/cache", () => ({ cacheLife: () => undefined }));

// Metadane SEO każdej strony publicznej z sitemap: tytuł, opis ≤ 160 znaków, canonical na www.wydolni.pl
// (dokładnie ten adres, pod którym strona jest w sitemap). Trasy dynamiczne dostają parametry z sitemap.
const allPages = import.meta.glob<{ metadata?: unknown; generateMetadata?: (p: { params: Promise<Record<string, string>> }) => Promise<unknown> }>(
  "./**/page.tsx",
);
// Nawiasy w nazwie grupy tras są wzorcem globa, więc filtrujemy po kluczu.
const pages = Object.fromEntries(Object.entries(allPages).filter(([k]) => k.startsWith("./(public)/")));

type Meta = { title?: unknown; description?: string | null; alternates?: { canonical?: unknown } };

/** Dopasowuje ścieżkę z sitemap do pliku strony i zwraca parametry trasy dynamicznej. */
function match(pathname: string): { file: string; params: Record<string, string> } | null {
  const segs = pathname.split("/").filter(Boolean);
  // Trasa statyczna wygrywa z dynamiczną (jak w Next): /plany/od-zera-do-5-km to nie /plany/[slug].
  for (const file of Object.keys(pages).sort((a, b) => Number(a.includes("[")) - Number(b.includes("[")))) {
    const pattern = file.replace("./(public)/", "").replace(/\/?page\.tsx$/, "").split("/").filter((s) => s && !s.startsWith("("));
    if (pattern.length !== segs.length) continue;
    const params: Record<string, string> = {};
    const ok = pattern.every((p, i) => {
      if (p.startsWith("[")) {
        params[p.slice(1, -1)] = decodeURIComponent(segs[i]!);
        return true;
      }
      return p === segs[i];
    });
    if (ok) return { file, params };
  }
  return null;
}

// Jawna lista wyjątków od limitu 60 znaków (SERP ucina ok. 60); pusta = wszystkie tytuły się mieszczą.
const LONG_TITLE_ALLOWED = new Set<string>([]);
const entries = sitemap().map((e) => new URL(e.url));
const titleText = (t: unknown): string => (typeof t === "string" ? t : t && typeof t === "object" ? String((t as { absolute?: string; default?: string }).absolute ?? (t as { default?: string }).default ?? "") : "");

// Compiling a page for the first time takes seconds on a busy machine. It happens here, so that time does not count
// against the limit of whichever test happens to open the page first.
beforeAll(async () => {
  await Promise.all(Object.values(pages).map((load) => load()));
}, 120_000);

describe("metadane stron publicznych z sitemap", () => {
  it("sitemap jest na www.wydolni.pl", () => {
    expect(new Set(entries.map((u) => u.origin))).toEqual(new Set(["https://www.wydolni.pl"]));
  });

  for (const url of entries) {
    const path = url.pathname;
    it(`${path} — tytuł, opis ≤ 160, canonical`, async () => {
      const m = path === "/" ? { file: "./(public)/page.tsx", params: {} } : match(path);
      expect(m, "sitemap wskazuje trasę bez pliku strony w (public)").not.toBeNull();
      if (!m) return;
      const mod = await pages[m.file]!();
      const meta = (mod.generateMetadata ? await mod.generateMetadata({ params: Promise.resolve(m.params) }) : mod.metadata) as Meta | undefined;
      expect(meta, "brak metadata/generateMetadata").toBeDefined();
      expect(titleText(meta!.title).trim().length, "pusty tytuł").toBeGreaterThan(0);
      const d = meta!.description ?? "";
      expect(d.length, `opis za krótki (${d.length} zn., min. 50)`).toBeGreaterThanOrEqual(50);
      expect(d.length, `opis ${d.length} zn.`).toBeLessThanOrEqual(160);
      const canonical = String(meta!.alternates?.canonical ?? "");
      expect(canonical, "brak canonical").not.toBe("");
      expect(canonical.replace(/\/$/, "")).toBe(url.href.replace(/\/$/, ""));
    });
  }

  // Unikalność tytułów i opisów w całym serwisie + długość tytułu (SERP ucina ok. 60 znaków; 70 to twardy limit).
  it("tytuły i opisy są unikalne, tytuł ≤ 60 znaków", async () => {
    const titles = new Map<string, string[]>();
    const descs = new Map<string, string[]>();
    const tooLong: string[] = [];
    for (const url of entries) {
      const m = url.pathname === "/" ? { file: "./(public)/page.tsx", params: {} } : match(url.pathname);
      if (!m) continue;
      const mod = await pages[m.file]!();
      const meta = (mod.generateMetadata ? await mod.generateMetadata({ params: Promise.resolve(m.params) }) : mod.metadata) as Meta | undefined;
      const t = titleText(meta?.title).trim();
      const d = (meta?.description ?? "").trim();
      if (t.length > 60 && !LONG_TITLE_ALLOWED.has(url.pathname)) tooLong.push(`${url.pathname} (${t.length} zn.)`);
      titles.set(t, [...(titles.get(t) ?? []), url.pathname]);
      descs.set(d, [...(descs.get(d) ?? []), url.pathname]);
    }
    const dup = (m: Map<string, string[]>) => [...m.values()].filter((v) => v.length > 1).map((v) => v.join(" = "));
    expect(tooLong, "tytuły dłuższe niż 60 znaków").toEqual([]);
    expect(dup(titles), "powtórzone tytuły").toEqual([]);
    expect(dup(descs), "powtórzone opisy").toEqual([]);
  });
});

// Every static (non-dynamic) public page either carries a canonical URL or is explicitly kept out of the index.
// Dynamic routes are covered above through their sitemap entries.
describe("canonical on every static public page", () => {
  const staticPages = Object.keys(pages).filter((f) => !f.includes("["));

  it("finds the static public pages", () => {
    expect(staticPages.length).toBeGreaterThan(50);
  });

  for (const file of staticPages) {
    it(`${file} — canonical or noindex`, async () => {
      const mod = await pages[file]!();
      const meta = (mod.generateMetadata ? await mod.generateMetadata({ params: Promise.resolve({}) }) : mod.metadata) as
        | (Meta & { robots?: { index?: boolean } | string })
        | undefined;
      expect(meta, "no metadata/generateMetadata").toBeDefined();
      const robots = meta!.robots;
      const noindex = typeof robots === "string" ? robots.includes("noindex") : robots?.index === false;
      const canonical = String(meta!.alternates?.canonical ?? "");
      expect(canonical !== "" || noindex, "no canonical and not noindex").toBe(true);
    });
  }
});

// RSS autodiscovery: the feed link is in <head> of the home page, the blog index and every post.
describe("RSS autodiscovery", () => {
  const feed = "https://www.wydolni.pl/blog/rss.xml";
  const rss = (m: unknown) => (m as { alternates?: { types?: Record<string, { url: string }[]> } }).alternates?.types?.["application/rss+xml"]?.map((l) => l.url);

  it("home page and blog index link the feed", async () => {
    expect(rss((await pages["./(public)/page.tsx"]!()).metadata)).toEqual([feed]);
    const blog = await pages["./(public)/blog/page.tsx"]!();
    expect(rss(await blog.generateMetadata!({ params: Promise.resolve({}) }))).toEqual([feed]);
  });

  it("post pages link the feed and keep their canonical", async () => {
    const mod = await pages["./(public)/blog/[slug]/page.tsx"]!();
    const { getPublishedPosts } = await import("@/lib/blog");
    const post = getPublishedPosts()[0];
    if (!post) return; // no published posts yet: the page is a 404 placeholder
    const meta = (await mod.generateMetadata!({ params: Promise.resolve({ slug: post.frontmatter.slug }) })) as Meta;
    expect(rss(meta)).toEqual([feed]);
    expect(String(meta.alternates?.canonical)).toBe(`https://www.wydolni.pl/blog/${post.frontmatter.slug}`);
  });
});

// Każdy Article JSON-LD w poradnikach i planach ma datePublished i dateModified (sygnał świeżości),
// a daty mają format RRRR-MM-DD i są powtórzone w OG (article:published_time / modified_time).
const articleSources = import.meta.glob<string>("./**/page.tsx", { query: "?raw", import: "default", eager: true });

describe("Article JSON-LD w poradnikach i planach", () => {
  const withArticle = Object.entries(articleSources).filter(
    ([file, src]) => /^\.\/\(public\)\/(poradniki|plany)\/[^/]+\/page\.tsx$/.test(file) && src.includes("articleJsonLd("),
  );

  it("znajduje poradniki i plany z Article", () => {
    expect(withArticle.length).toBeGreaterThanOrEqual(10);
  });

  for (const [file, src] of withArticle) {
    it(`${file} — datePublished, dateModified i czas w OG`, () => {
      expect(src, "brak datePublished").toMatch(/datePublished:\s*PUBLISHED/);
      expect(src, "brak dateModified").toMatch(/dateModified:\s*MODIFIED/);
      expect(src, "brak modifiedTime w OG").toMatch(/modifiedTime:\s*MODIFIED/);
      expect(src, "MODIFIED w formacie RRRR-MM-DD").toMatch(/export const MODIFIED = "\d{4}-\d{2}-\d{2}"/);
    });
  }
});

// Every guide/plan Article goes through the shared builder (absolute image, author, mainEntityOfPage).
describe("Article JSON-LD builder in guides and plans", () => {
  const pages = Object.entries(articleSources).filter(([file]) => /^\.\/\(public\)\/(poradniki)\/[^/]+\/page\.tsx$/.test(file));
  for (const [file, src] of pages) {
    it(`${file} — uses articleJsonLd, no hand-built Article`, () => {
      expect(src).toContain("articleJsonLd(");
      expect(src).not.toContain('"@type": "Article"');
    });
  }
});

// Hub pages carry an ItemList with absolute URLs and consecutive positions (structured data for the link lists).
describe("ItemList JSON-LD on hubs", () => {
  const hubs = ["kalkulatory", "tempo", "tabela-tempa", "slownik"];
  const find = (node: unknown): { itemListElement: { position: number; url: string }[] } | null => {
    if (Array.isArray(node)) return node.map(find).find(Boolean) ?? null;
    if (node && typeof node === "object") {
      const o = node as Record<string, unknown>;
      if (o["@type"] === "ItemList") return o as never;
      return Object.values(o).map(find).find(Boolean) ?? null;
    }
    return null;
  };

  for (const hub of hubs) {
    it(`/${hub} has an ItemList with absolute URLs and positions 1..n`, async () => {
      const { renderToStaticMarkup } = await import("react-dom/server");
      const { createElement } = await import("react");
      const mod = (await pages[`./(public)/${hub}/page.tsx`]!()) as unknown as { default: () => React.ReactElement };
      const html = renderToStaticMarkup(createElement(mod.default));
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
      expect(json, "no JSON-LD script").toBeDefined();
      const list = find(JSON.parse(json!));
      expect(list, "no ItemList").not.toBeNull();
      const items = list!.itemListElement;
      expect(items.length).toBeGreaterThan(0);
      items.forEach((it, i) => {
        expect(it.position).toBe(i + 1);
        expect(it.url.startsWith("https://www.wydolni.pl/")).toBe(true);
      });
    });
  }
});
